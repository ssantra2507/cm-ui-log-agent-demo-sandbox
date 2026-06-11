import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import {
  IndicatorProfileService,
  DashboardService,
  SmarTrackCompileDrillDownInput,
  SmarTrackCompileDrillDownResults,
  SmarTrackCompileEncountersGet,
  SmarTrackCompileDrillDownEncounterItems,
  SmarTrackRules,
} from 'projects/cm-midas-api';
import { IndicatorDrilldownService } from './indicator-drilldown.service';

describe('IndicatorDrilldownService', () => {
  let service: IndicatorDrilldownService;
  let indicatorProfileServiceSpy: jasmine.SpyObj<IndicatorProfileService>;
  let dashboardServiceSpy: jasmine.SpyObj<DashboardService>;

  // Test Data Factories
  const createMockDrillDownInput = (overrides?: Partial<SmarTrackCompileDrillDownInput>): SmarTrackCompileDrillDownInput => ({
    CurPage: 1,
    PageSize: 7,
    ...overrides,
  });

  const createMockDrillDownResults = (overrides?: Partial<SmarTrackCompileDrillDownResults>): SmarTrackCompileDrillDownResults => ({
    Encounters: [],
    NonPatients: [],
    PageCountEncounters: 1,
    PageCountNonPatients: 0,
    ...overrides,
  });

  const createMockEncounterItems = (overrides?: Partial<SmarTrackCompileDrillDownEncounterItems>): SmarTrackCompileDrillDownEncounterItems => ({
    EncounterItems: [],
    Labels: [],
    ...overrides,
  });

  const createMockIndicatorDefinition = (overrides?: Partial<SmarTrackRules>): SmarTrackRules => ({
    OID: 100,
    Name: 'Test Indicator',
    DefaultFunction: { Code: 'CI,CME' },
    Active: true,
    ...overrides,
  });

  beforeEach(() => {
    indicatorProfileServiceSpy = jasmine.createSpyObj('IndicatorProfileService', [
      'smarTrackCompileDrillDown',
      'smarTrackCompileEncountersGet',
    ]);

    dashboardServiceSpy = jasmine.createSpyObj('DashboardService', [
      'getIndicatorGraph',
    ]);

    TestBed.configureTestingModule({
      providers: [
        IndicatorDrilldownService,
        { provide: IndicatorProfileService, useValue: indicatorProfileServiceSpy },
        { provide: DashboardService, useValue: dashboardServiceSpy },
      ],
    });

    service = TestBed.inject(IndicatorDrilldownService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('getDrillDownResults', () => {
    it('should call smarTrackCompileDrillDown with the provided input', (done) => {
      const mockInput = createMockDrillDownInput();
      const mockResult = createMockDrillDownResults();

      indicatorProfileServiceSpy.smarTrackCompileDrillDown.and.returnValue(of(mockResult) as any);

      service.getDrillDownResults(mockInput).subscribe({
        next: (result) => {
          expect(result).toEqual(mockResult);
          expect(indicatorProfileServiceSpy.smarTrackCompileDrillDown).toHaveBeenCalledOnceWith(mockInput);
          done();
        },
      });
    });

    it('should return results with encounters data', (done) => {
      const mockInput = createMockDrillDownInput();
      const mockResult = createMockDrillDownResults({
        Encounters: [{ EncounterLFN: 1, NumberOfTimes: '2' }],
        PageCountEncounters: 3,
      });

      indicatorProfileServiceSpy.smarTrackCompileDrillDown.and.returnValue(of(mockResult) as any);

      service.getDrillDownResults(mockInput).subscribe({
        next: (result) => {
          expect(result.Encounters.length).toBe(1);
          expect(result.Encounters[0].EncounterLFN).toBe(1);
          expect(result.PageCountEncounters).toBe(3);
          done();
        },
      });
    });

    it('should return results with non-patient data only', (done) => {
      const mockInput = createMockDrillDownInput();
      const mockResult = createMockDrillDownResults({
        Encounters: [],
        NonPatients: [{ NonPatientID: 'NP001', Name: 'Test Patient', EventDate: '01/01/2024' }],
        PageCountNonPatients: 1,
      });

      indicatorProfileServiceSpy.smarTrackCompileDrillDown.and.returnValue(of(mockResult) as any);

      service.getDrillDownResults(mockInput).subscribe({
        next: (result) => {
          expect(result.NonPatients.length).toBe(1);
          expect(result.NonPatients[0].NonPatientID).toBe('NP001');
          expect(result.Encounters.length).toBe(0);
          done();
        },
      });
    });

    it('should return results with both encounters and non-patients', (done) => {
      const mockInput = createMockDrillDownInput();
      const mockResult = createMockDrillDownResults({
        Encounters: [{ EncounterLFN: 1 }],
        NonPatients: [{ NonPatientID: 'NP001' }],
        PageCountEncounters: 1,
        PageCountNonPatients: 1,
      });

      indicatorProfileServiceSpy.smarTrackCompileDrillDown.and.returnValue(of(mockResult) as any);

      service.getDrillDownResults(mockInput).subscribe({
        next: (result) => {
          expect(result.Encounters.length).toBe(1);
          expect(result.NonPatients.length).toBe(1);
          done();
        },
      });
    });

    it('should handle pagination parameters correctly', (done) => {
      const mockInput = createMockDrillDownInput({ CurPage: 3, PageSize: 10 });
      const mockResult = createMockDrillDownResults({ PageCountEncounters: 5 });

      indicatorProfileServiceSpy.smarTrackCompileDrillDown.and.returnValue(of(mockResult) as any);

      service.getDrillDownResults(mockInput).subscribe({
        next: (result) => {
          expect(indicatorProfileServiceSpy.smarTrackCompileDrillDown).toHaveBeenCalledWith(
            jasmine.objectContaining({ CurPage: 3, PageSize: 10 })
          );
          done();
        },
      });
    });

    it('should propagate errors from the API', (done) => {
      const mockInput = createMockDrillDownInput();
      const error = new Error('API Error');

      indicatorProfileServiceSpy.smarTrackCompileDrillDown.and.returnValue(throwError(() => error));

      service.getDrillDownResults(mockInput).subscribe({
        error: (err) => {
          expect(err).toBe(error);
          expect(indicatorProfileServiceSpy.smarTrackCompileDrillDown).toHaveBeenCalledOnceWith(mockInput);
          done();
        },
      });
    });

    it('should handle empty input object', (done) => {
      const mockInput: SmarTrackCompileDrillDownInput = {};
      const mockResult = createMockDrillDownResults();

      indicatorProfileServiceSpy.smarTrackCompileDrillDown.and.returnValue(of(mockResult) as any);

      service.getDrillDownResults(mockInput).subscribe({
        next: (result) => {
          expect(result).toBeDefined();
          expect(indicatorProfileServiceSpy.smarTrackCompileDrillDown).toHaveBeenCalledWith(mockInput);
          done();
        },
      });
    });
  });

  describe('getEncounters', () => {
    it('should call smarTrackCompileEncountersGet with the provided payload', (done) => {
      const mockPayload: SmarTrackCompileEncountersGet = {
        objDD: { Encounters: [{ EncounterLFN: 1 }] },
      };
      const mockResult = createMockEncounterItems({
        EncounterItems: [{ DisplayData: [{ DisplayText: 'Patient A' }], EncounterLFN: 1, PatientLFN: 100 }],
        Labels: [{ Label: 'Name', Width: 150 }],
      });

      indicatorProfileServiceSpy.smarTrackCompileEncountersGet.and.returnValue(of(mockResult) as any);

      service.getEncounters(mockPayload).subscribe({
        next: (result) => {
          expect(result).toEqual(mockResult);
          expect(indicatorProfileServiceSpy.smarTrackCompileEncountersGet).toHaveBeenCalledOnceWith(mockPayload);
          done();
        },
      });
    });

    it('should return encounter items with display data and labels', (done) => {
      const mockPayload: SmarTrackCompileEncountersGet = { objDD: {} };
      const mockResult = createMockEncounterItems({
        EncounterItems: [
          { DisplayData: [{ DisplayText: 'Item 1' }, { DisplayText: '01/01/2025' }], EncounterLFN: 1, PatientLFN: 100 },
          { DisplayData: [{ DisplayText: 'Item 2' }, { DisplayText: '02/01/2025' }], EncounterLFN: 2, PatientLFN: 101 },
        ],
        Labels: [
          { Label: 'Name', Width: 200 },
          { Label: 'Date', Width: 100 },
        ],
      });

      indicatorProfileServiceSpy.smarTrackCompileEncountersGet.and.returnValue(of(mockResult) as any);

      service.getEncounters(mockPayload).subscribe({
        next: (result) => {
          expect(result.EncounterItems.length).toBe(2);
          expect(result.Labels.length).toBe(2);
          expect(result.EncounterItems[0].EncounterLFN).toBe(1);
          expect(result.Labels[0].Label).toBe('Name');
          done();
        },
      });
    });

    it('should handle empty encounter results', (done) => {
      const mockPayload: SmarTrackCompileEncountersGet = { objDD: {} };
      const mockResult = createMockEncounterItems();

      indicatorProfileServiceSpy.smarTrackCompileEncountersGet.and.returnValue(of(mockResult) as any);

      service.getEncounters(mockPayload).subscribe({
        next: (result) => {
          expect(result.EncounterItems.length).toBe(0);
          expect(result.Labels.length).toBe(0);
          done();
        },
      });
    });

    it('should handle encounter items with multiple display columns', (done) => {
      const mockPayload: SmarTrackCompileEncountersGet = { objDD: {} };
      const mockResult = createMockEncounterItems({
        EncounterItems: [
          {
            DisplayData: [
              { DisplayText: 'Account-123' },
              { DisplayText: 'John Doe' },
              { DisplayText: '01/15/2025' },
              { DisplayText: 'Cardiology' },
            ],
            EncounterLFN: 1,
            PatientLFN: 100,
          },
        ],
        Labels: [
          { Label: 'Account', Width: 100 },
          { Label: 'Name', Width: 150 },
          { Label: 'Date', Width: 100 },
          { Label: 'Department', Width: 120 },
        ],
      });

      indicatorProfileServiceSpy.smarTrackCompileEncountersGet.and.returnValue(of(mockResult) as any);

      service.getEncounters(mockPayload).subscribe({
        next: (result) => {
          expect(result.EncounterItems[0].DisplayData.length).toBe(4);
          expect(result.Labels.length).toBe(4);
          expect(result.EncounterItems[0].DisplayData[1].DisplayText).toBe('John Doe');
          done();
        },
      });
    });

    it('should propagate errors from the API', (done) => {
      const mockPayload: SmarTrackCompileEncountersGet = { objDD: {} };
      const error = new Error('Encounter API Error');

      indicatorProfileServiceSpy.smarTrackCompileEncountersGet.and.returnValue(throwError(() => error));

      service.getEncounters(mockPayload).subscribe({
        error: (err) => {
          expect(err).toBe(error);
          expect(indicatorProfileServiceSpy.smarTrackCompileEncountersGet).toHaveBeenCalledOnceWith(mockPayload);
          done();
        },
      });
    });

    it('should handle payload with complex drill-down data', (done) => {
      const mockPayload: SmarTrackCompileEncountersGet = {
        objDD: {
          Encounters: [{ EncounterLFN: 1 }, { EncounterLFN: 2 }],
          PageCountEncounters: 2,
          DrillDownType: 'Encounter',
        },
      };
      const mockResult = createMockEncounterItems({
        EncounterItems: [
          { DisplayData: [{ DisplayText: 'Data1' }], EncounterLFN: 1, PatientLFN: 100 },
          { DisplayData: [{ DisplayText: 'Data2' }], EncounterLFN: 2, PatientLFN: 101 },
        ],
      });

      indicatorProfileServiceSpy.smarTrackCompileEncountersGet.and.returnValue(of(mockResult) as any);

      service.getEncounters(mockPayload).subscribe({
        next: (result) => {
          expect(result.EncounterItems.length).toBe(2);
          done();
        },
      });
    });
  });

  describe('getIndicatorDefinition', () => {
    describe('basic functionality', () => {
      it('should call getIndicatorGraph with the provided indicator OID', (done) => {
        const indicatorOID = 100;
        const mockResult = createMockIndicatorDefinition();

        dashboardServiceSpy.getIndicatorGraph.and.returnValue(of(mockResult) as any);

        service.getIndicatorDefinition(indicatorOID).subscribe({
          next: (result) => {
            expect(result).toEqual(mockResult);
            expect(dashboardServiceSpy.getIndicatorGraph).toHaveBeenCalledOnceWith(indicatorOID);
            done();
          },
        });
      });

      it('should return an Observable of SmarTrackRules', (done) => {
        const mockResult = createMockIndicatorDefinition();
        dashboardServiceSpy.getIndicatorGraph.and.returnValue(of(mockResult) as any);

        const result$ = service.getIndicatorDefinition(100);

        expect(result$.subscribe).toBeDefined();
        result$.subscribe({
          next: (result) => {
            expect(result).toEqual(mockResult);
            done();
          },
        });
      });

      it('should handle the type casting correctly', (done) => {
        const mockResult = createMockIndicatorDefinition();
        dashboardServiceSpy.getIndicatorGraph.and.returnValue(of(mockResult) as any);

        service.getIndicatorDefinition(100).subscribe({
          next: (result) => {
            expect(result.OID).toBe(100);
            expect(result.Name).toBe('Test Indicator');
            done();
          },
        });
      });
    });

    describe('indicator OID variations', () => {
      it('should handle positive OID values', (done) => {
        const testOIDs = [1, 100, 999];
        let completedTests = 0;

        testOIDs.forEach((oid) => {
          const mockResult = createMockIndicatorDefinition({ OID: oid });
          dashboardServiceSpy.getIndicatorGraph.and.returnValue(of(mockResult) as any);

          service.getIndicatorDefinition(oid).subscribe({
            next: (result) => {
              expect(result.OID).toBe(oid);
              expect(dashboardServiceSpy.getIndicatorGraph).toHaveBeenCalledWith(oid);
              completedTests++;
              if (completedTests === testOIDs.length) {
                done();
              }
            },
          });
        });
      });

      it('should handle zero OID', (done) => {
        const mockResult = createMockIndicatorDefinition({ OID: 0 });
        dashboardServiceSpy.getIndicatorGraph.and.returnValue(of(mockResult) as any);

        service.getIndicatorDefinition(0).subscribe({
          next: (result) => {
            expect(dashboardServiceSpy.getIndicatorGraph).toHaveBeenCalledWith(0);
            expect(result.OID).toBe(0);
            done();
          },
        });
      });

      it('should handle negative OID (API validation)', (done) => {
        const mockResult = createMockIndicatorDefinition({ OID: -1 });
        dashboardServiceSpy.getIndicatorGraph.and.returnValue(of(mockResult) as any);

        service.getIndicatorDefinition(-1).subscribe({
          next: (result) => {
            expect(dashboardServiceSpy.getIndicatorGraph).toHaveBeenCalledWith(-1);
            expect(result.OID).toBe(-1);
            done();
          },
        });
      });
    });

    describe('DefaultFunction property variations', () => {
      it('should return indicator definition with default function', (done) => {
        const mockResult = createMockIndicatorDefinition({
          OID: 123,
          Name: 'Readmission Rate',
          DefaultFunction: { Code: 'CI,CME,RE' },
        });

        dashboardServiceSpy.getIndicatorGraph.and.returnValue(of(mockResult) as any);

        service.getIndicatorDefinition(123).subscribe({
          next: (result) => {
            expect(result.OID).toBe(123);
            expect(result.Name).toBe('Readmission Rate');
            expect(result.DefaultFunction?.Code).toBe('CI,CME,RE');
            done();
          },
        });
      });

      it('should handle indicator definition with single function code', (done) => {
        const mockResult = createMockIndicatorDefinition({
          DefaultFunction: { Code: 'CI' },
        });

        dashboardServiceSpy.getIndicatorGraph.and.returnValue(of(mockResult) as any);

        service.getIndicatorDefinition(100).subscribe({
          next: (result) => {
            expect(result.DefaultFunction?.Code).toBe('CI');
            done();
          },
        });
      });

      it('should handle indicator definition with no default function', (done) => {
        const mockResult = createMockIndicatorDefinition({
          DefaultFunction: undefined,
        });

        dashboardServiceSpy.getIndicatorGraph.and.returnValue(of(mockResult) as any);

        service.getIndicatorDefinition(789).subscribe({
          next: (result) => {
            expect(result.DefaultFunction).toBeUndefined();
            done();
          },
        });
      });

      it('should handle indicator definition with empty DefaultFunction Code', (done) => {
        const mockResult = createMockIndicatorDefinition({
          DefaultFunction: { Code: '' },
        });

        dashboardServiceSpy.getIndicatorGraph.and.returnValue(of(mockResult) as any);

        service.getIndicatorDefinition(100).subscribe({
          next: (result) => {
            expect(result.DefaultFunction?.Code).toBe('');
            done();
          },
        });
      });

      it('should handle indicator definition with null DefaultFunction', (done) => {
        const mockResult = createMockIndicatorDefinition({
          DefaultFunction: null,
        });

        dashboardServiceSpy.getIndicatorGraph.and.returnValue(of(mockResult) as any);

        service.getIndicatorDefinition(100).subscribe({
          next: (result) => {
            expect(result.DefaultFunction).toBeNull();
            done();
          },
        });
      });
    });

    describe('indicator definition property variations', () => {
      it('should return indicator with active status', (done) => {
        const mockResult = createMockIndicatorDefinition({ Active: true });

        dashboardServiceSpy.getIndicatorGraph.and.returnValue(of(mockResult) as any);

        service.getIndicatorDefinition(456).subscribe({
          next: (result) => {
            expect(result.Active).toBe(true);
            done();
          },
        });
      });

      it('should return indicator with inactive status', (done) => {
        const mockResult = createMockIndicatorDefinition({ Active: false });

        dashboardServiceSpy.getIndicatorGraph.and.returnValue(of(mockResult) as any);

        service.getIndicatorDefinition(100).subscribe({
          next: (result) => {
            expect(result.Active).toBe(false);
            done();
          },
        });
      });

      it('should return indicator with additional properties', (done) => {
        const mockResult = createMockIndicatorDefinition({
          OID: 321,
          Name: 'Quality Metric',
          Code: 'QM001',
          Instructions: 'Follow standard protocol',
          SystemIndicator: true,
        });

        dashboardServiceSpy.getIndicatorGraph.and.returnValue(of(mockResult) as any);

        service.getIndicatorDefinition(321).subscribe({
          next: (result) => {
            expect(result.Code).toBe('QM001');
            expect(result.Instructions).toBe('Follow standard protocol');
            expect(result.SystemIndicator).toBe(true);
            done();
          },
        });
      });

      it('should return indicator with minimal properties', (done) => {
        const mockResult: SmarTrackRules = { OID: 100 };

        dashboardServiceSpy.getIndicatorGraph.and.returnValue(of(mockResult) as any);

        service.getIndicatorDefinition(100).subscribe({
          next: (result) => {
            expect(result.OID).toBe(100);
            expect(result.Name).toBeUndefined();
            done();
          },
        });
      });
    });

    describe('error handling', () => {
      it('should propagate API errors', (done) => {
        const error = new Error('Indicator not found');

        dashboardServiceSpy.getIndicatorGraph.and.returnValue(throwError(() => error));

        service.getIndicatorDefinition(999).subscribe({
          error: (err) => {
            expect(err).toBe(error);
            expect(err.message).toBe('Indicator not found');
            expect(dashboardServiceSpy.getIndicatorGraph).toHaveBeenCalledOnceWith(999);
            done();
          },
        });
      });

      it('should propagate HTTP 404 errors', (done) => {
        const httpError = { status: 404, message: 'Not Found' };
        dashboardServiceSpy.getIndicatorGraph.and.returnValue(throwError(() => httpError));

        service.getIndicatorDefinition(999).subscribe({
          error: (err) => {
            expect(err.status).toBe(404);
            done();
          },
        });
      });

      it('should propagate HTTP 500 errors', (done) => {
        const httpError = { status: 500, message: 'Internal Server Error' };
        dashboardServiceSpy.getIndicatorGraph.and.returnValue(throwError(() => httpError));

        service.getIndicatorDefinition(100).subscribe({
          error: (err) => {
            expect(err.status).toBe(500);
            done();
          },
        });
      });

      it('should propagate unauthorized errors', (done) => {
        const authError = { status: 401, message: 'Unauthorized' };
        dashboardServiceSpy.getIndicatorGraph.and.returnValue(throwError(() => authError));

        service.getIndicatorDefinition(100).subscribe({
          error: (err) => {
            expect(err.status).toBe(401);
            done();
          },
        });
      });
    });

    describe('Observable behavior', () => {
      it('should complete the Observable after emitting value', (done) => {
        const mockResult = createMockIndicatorDefinition();
        dashboardServiceSpy.getIndicatorGraph.and.returnValue(of(mockResult) as any);

        service.getIndicatorDefinition(100).subscribe({
          next: (result) => {
            expect(result).toEqual(mockResult);
          },
          complete: () => {
            done();
          },
        });
      });

      it('should be cold Observable (lazy execution)', () => {
        const mockResult = createMockIndicatorDefinition();
        dashboardServiceSpy.getIndicatorGraph.and.returnValue(of(mockResult) as any);

        // Create observable but don't subscribe
        service.getIndicatorDefinition(100);

        // API should not be called until subscription
        expect(dashboardServiceSpy.getIndicatorGraph).not.toHaveBeenCalled();
      });

      it('should call API only when subscribed', (done) => {
        const mockResult = createMockIndicatorDefinition();
        dashboardServiceSpy.getIndicatorGraph.and.returnValue(of(mockResult) as any);

        const observable$ = service.getIndicatorDefinition(100);
        expect(dashboardServiceSpy.getIndicatorGraph).not.toHaveBeenCalled();

        observable$.subscribe({
          next: () => {
            expect(dashboardServiceSpy.getIndicatorGraph).toHaveBeenCalledTimes(1);
            done();
          },
        });
      });
    });

    describe('edge cases', () => {
      it('should handle same OID called multiple times', (done) => {
        const mockResult = createMockIndicatorDefinition();
        dashboardServiceSpy.getIndicatorGraph.and.returnValue(of(mockResult) as any);

        let callCount = 0;
        const expectedCalls = 3;

        for (let i = 0; i < expectedCalls; i++) {
          service.getIndicatorDefinition(100).subscribe({
            next: (result) => {
              expect(result.OID).toBe(100);
              callCount++;
              if (callCount === expectedCalls) {
                expect(dashboardServiceSpy.getIndicatorGraph).toHaveBeenCalledTimes(expectedCalls);
                done();
              }
            },
          });
        }
      });

      it('should handle indicator with null Name', (done) => {
        const mockResult = createMockIndicatorDefinition({ Name: null });
        dashboardServiceSpy.getIndicatorGraph.and.returnValue(of(mockResult) as any);

        service.getIndicatorDefinition(100).subscribe({
          next: (result) => {
            expect(result.Name).toBeNull();
            done();
          },
        });
      });

      it('should handle indicator with empty string Name', (done) => {
        const mockResult = createMockIndicatorDefinition({ Name: '' });
        dashboardServiceSpy.getIndicatorGraph.and.returnValue(of(mockResult) as any);

        service.getIndicatorDefinition(100).subscribe({
          next: (result) => {
            expect(result.Name).toBe('');
            done();
          },
        });
      });
    });
  });

  describe('service integration', () => {
    it('should have all required dependencies injected', () => {
      expect(service['indicatorProfileService']).toBe(indicatorProfileServiceSpy);
      expect(service['dashboardServiceApi']).toBe(dashboardServiceSpy);
    });

    it('should be provided in root', () => {
      expect(service).toBeTruthy();
      const metadata = (IndicatorDrilldownService as any).__annotations__?.[0] ||
                       (IndicatorDrilldownService as any).ɵprov;
      expect(metadata).toBeDefined();
    });
  });

  describe('method return types', () => {
    it('getDrillDownResults should return Observable', () => {
      const mockInput = createMockDrillDownInput();
      const mockResult = createMockDrillDownResults();
      indicatorProfileServiceSpy.smarTrackCompileDrillDown.and.returnValue(of(mockResult) as any);

      const result = service.getDrillDownResults(mockInput);
      expect(result.subscribe).toBeDefined();
    });

    it('getEncounters should return Observable', () => {
      const mockPayload: SmarTrackCompileEncountersGet = { objDD: {} };
      const mockResult = createMockEncounterItems();
      indicatorProfileServiceSpy.smarTrackCompileEncountersGet.and.returnValue(of(mockResult) as any);

      const result = service.getEncounters(mockPayload);
      expect(result.subscribe).toBeDefined();
    });

    it('getIndicatorDefinition should return Observable', () => {
      const mockResult = createMockIndicatorDefinition();
      dashboardServiceSpy.getIndicatorGraph.and.returnValue(of(mockResult) as any);

      const result = service.getIndicatorDefinition(100);
      expect(result.subscribe).toBeDefined();
    });
  });
});
