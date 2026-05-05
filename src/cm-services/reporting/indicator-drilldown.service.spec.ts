import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import {
  IndicatorProfileService,
  SmarTrackCompileDrillDownInput,
  SmarTrackCompileDrillDownResults,
  SmarTrackCompileEncountersGet,
  SmarTrackCompileDrillDownEncounterItems,
} from 'projects/cm-midas-api';
import { IndicatorDrilldownService } from './indicator-drilldown.service';

describe('IndicatorDrilldownService', () => {
  let service: IndicatorDrilldownService;
  let indicatorProfileServiceSpy: jasmine.SpyObj<IndicatorProfileService>;

  beforeEach(() => {
    indicatorProfileServiceSpy = jasmine.createSpyObj('IndicatorProfileService', [
      'smarTrackCompileDrillDown',
      'smarTrackCompileEncountersGet',
    ]);

    TestBed.configureTestingModule({
      providers: [
        IndicatorDrilldownService,
        { provide: IndicatorProfileService, useValue: indicatorProfileServiceSpy },
      ],
    });

    service = TestBed.inject(IndicatorDrilldownService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('getDrillDownResults', () => {
    it('should call smarTrackCompileDrillDown with the provided input', () => {
      const mockInput: SmarTrackCompileDrillDownInput = {
        CurPage: 1,
        PageSize: 7,
      };
      const mockResult: SmarTrackCompileDrillDownResults = {
        Encounters: [],
        NonPatients: [],
        PageCountEncounters: 1,
        PageCountNonPatients: 0,
      };

      indicatorProfileServiceSpy.smarTrackCompileDrillDown.and.returnValue(of(mockResult) as any);

      service.getDrillDownResults(mockInput).subscribe((result) => {
        expect(result).toEqual(mockResult);
      });

      expect(indicatorProfileServiceSpy.smarTrackCompileDrillDown).toHaveBeenCalledOnceWith(mockInput);
    });

    it('should return results with encounters data', () => {
      const mockInput: SmarTrackCompileDrillDownInput = {};
      const mockResult: SmarTrackCompileDrillDownResults = {
        Encounters: [{ EncounterLFN: 1, NumberOfTimes: '2' }],
        PageCountEncounters: 3,
      };

      indicatorProfileServiceSpy.smarTrackCompileDrillDown.and.returnValue(of(mockResult) as any);

      service.getDrillDownResults(mockInput).subscribe((result) => {
        expect(result.Encounters.length).toBe(1);
        expect(result.PageCountEncounters).toBe(3);
      });
    });

    it('should return results with non-patient data only', () => {
      const mockInput: SmarTrackCompileDrillDownInput = {};
      const mockResult: SmarTrackCompileDrillDownResults = {
        Encounters: [],
        NonPatients: [{ NonPatientID: 'NP001', Name: 'Test' }],
        PageCountNonPatients: 1,
      };

      indicatorProfileServiceSpy.smarTrackCompileDrillDown.and.returnValue(of(mockResult) as any);

      service.getDrillDownResults(mockInput).subscribe((result) => {
        expect(result.NonPatients.length).toBe(1);
        expect(result.Encounters.length).toBe(0);
      });
    });
  });

  describe('getEncounters', () => {
    it('should call smarTrackCompileEncountersGet with the provided payload', () => {
      const mockPayload: SmarTrackCompileEncountersGet = {
        objDD: { Encounters: [{ EncounterLFN: 1 }] },
      };
      const mockResult: SmarTrackCompileDrillDownEncounterItems = {
        EncounterItems: [{ DisplayData: [{ DisplayText: 'Patient A' }] }],
        Labels: [{ Label: 'Name', Width: 150 }],
      };

      indicatorProfileServiceSpy.smarTrackCompileEncountersGet.and.returnValue(of(mockResult) as any);

      service.getEncounters(mockPayload).subscribe((result) => {
        expect(result).toEqual(mockResult);
      });

      expect(indicatorProfileServiceSpy.smarTrackCompileEncountersGet).toHaveBeenCalledOnceWith(mockPayload);
    });

    it('should return encounter items and labels', () => {
      const mockPayload: SmarTrackCompileEncountersGet = { objDD: {} };
      const mockResult: SmarTrackCompileDrillDownEncounterItems = {
        EncounterItems: [
          { DisplayData: [{ DisplayText: 'Item 1' }, { DisplayText: '01/01/2025' }] },
          { DisplayData: [{ DisplayText: 'Item 2' }, { DisplayText: '02/01/2025' }] },
        ],
        Labels: [
          { Label: 'Name', Width: 200 },
          { Label: 'Date', Width: 100 },
        ],
      };

      indicatorProfileServiceSpy.smarTrackCompileEncountersGet.and.returnValue(of(mockResult) as any);

      service.getEncounters(mockPayload).subscribe((result) => {
        expect(result.EncounterItems.length).toBe(2);
        expect(result.Labels.length).toBe(2);
      });
    });

    it('should handle empty encounter results', () => {
      const mockPayload: SmarTrackCompileEncountersGet = { objDD: {} };
      const mockResult: SmarTrackCompileDrillDownEncounterItems = {
        EncounterItems: [],
        Labels: [],
      };

      indicatorProfileServiceSpy.smarTrackCompileEncountersGet.and.returnValue(of(mockResult) as any);

      service.getEncounters(mockPayload).subscribe((result) => {
        expect(result.EncounterItems.length).toBe(0);
        expect(result.Labels.length).toBe(0);
      });
    });
  });
});
