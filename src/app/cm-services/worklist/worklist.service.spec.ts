import { HttpClientTestingModule } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { WorklistService } from 'src/app/cm-services/public-api';
import { HttpClient } from '@angular/common/http';
import { WorklistService as ApiWorklistService } from 'projects/cm-midas-api';

xdescribe('WorklistService', () => {
  let service: WorklistService;
  let http: HttpClient;
  let apiWorklistService: ApiWorklistService;

  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [RouterTestingModule, HttpClientTestingModule],
      providers: [ApiWorklistService],
    })
  );

  beforeEach(() => {
    service = TestBed.inject(WorklistService);
    http = TestBed.inject(HttpClient);
    apiWorklistService = TestBed.inject(ApiWorklistService);
  });

  xit('should be created', () => {
    const service: WorklistService = TestBed.inject(WorklistService);
    expect(service).toBeTruthy();
  });

  xdescribe(`getDefaultReviewer`, () => {
    xit(`should get Default Reviewer`, () => {
      // Arrange
      const getSmarTrackWLReviewerSpy = spyOn(apiWorklistService, 'getSmarTrackWLReviewer').and.callThrough();

      // Act
      service.getDefaultReviewer();

      // Assert
      expect(getSmarTrackWLReviewerSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`getWorklistContent`, () => {
    xit(`should get Worklist Content`, () => {
      // Arrange
      const getSmarTrackWLCasesSpy = spyOn(apiWorklistService, 'getSmarTrackWLCases').and.callThrough();

      // Act
      service.getWorklistContent(1, 1, 'test', 1, true, [{ OID: 1, Name: 'test' }], false);

      // Assert
      expect(getSmarTrackWLCasesSpy).toHaveBeenCalled();
    });

    xit(`should get Worklist Content`, () => {
      // Arrange
      const getSmarTrackWLCasesSpy = spyOn(apiWorklistService, 'getSmarTrackWLCases').and.callThrough();

      // Act
      service.getWorklistContent(1, 1, 'test', 1, true, [{ OID: 1, Name: 'test' }], false);

      // Assert
      expect(getSmarTrackWLCasesSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`getWorklistBatch`, () => {
    xit(`should get Worklist Batch`, () => {
      // Arrange
      const getSmarTrackWLBatchSpy = spyOn(apiWorklistService, 'getSmarTrackWLBatch').and.callThrough();

      // Act
      service.getWorklistBatch(1, 1);

      // Assert
      expect(getSmarTrackWLBatchSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`getRulesList`, () => {
    xit(`should get Rules List`, () => {
      // Arrange
      const getSmarTrackWLRulesSpy = spyOn(apiWorklistService, 'getSmarTrackWLRules').and.callThrough();

      // Act
      service.getRulesList(1, 'test', 1, 1);

      // Assert
      expect(getSmarTrackWLRulesSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`getColumnSettings`, () => {
    xit(`should get Column Settings`, () => {
      // Arrange
      const getSmarTrackWLColumnSettingsSpy = spyOn(
        apiWorklistService,
        'getSmarTrackWLColumnSettings'
      ).and.callThrough();

      // Act(
      service.getColumnSettings();

      // Assert
      expect(getSmarTrackWLColumnSettingsSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`getDefaultColumnSettings`, () => {
    xit(`should get Default Column Settings`, () => {
      // Arrange
      const getSmarTrackWLDefaultColumnsSpy = spyOn(
        apiWorklistService,
        'getSmarTrackWLDefaultColumns'
      ).and.callThrough();

      // Act
      service.getDefaultColumnSettings();

      // Assert
      expect(getSmarTrackWLDefaultColumnsSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`saveColumnSettings`, () => {
    xit(`should save Column Settings`, () => {
      // Arrange
      const smarTrackWLColDataSetSpy = spyOn(apiWorklistService, 'smarTrackWLColDataSet').and.callThrough();

      // Act
      service.saveColumnSettings({ IncompleteWorklistsOnly: true, Columns: [], SortSettings: [] });

      // Assert
      expect(smarTrackWLColDataSetSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`isHCM`, () => {
    xit(`should return true`, () => {
      // Assert
      expect(service.isHCM('HCM Concurrent Review')).toBe(true);
    });
  });
});
