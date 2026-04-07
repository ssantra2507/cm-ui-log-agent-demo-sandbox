import { TestBed } from '@angular/core/testing';
import { HomeService } from 'projects/cm-midas-api';
import { ReportService } from 'src/cm-services/public-api';

describe('ReportService', () => {
  let service: ReportService;
  let apiHomeServiceSpy: jasmine.SpyObj<HomeService>;

  beforeEach(() => {
    apiHomeServiceSpy = jasmine.createSpyObj<HomeService>('HomeService', [
      'getReportsList',
      'getStandardReport',
      'getUserProccessingReports',
    ]);

    TestBed.configureTestingModule({
      providers: [
        ReportService,
        { provide: HomeService, useValue: apiHomeServiceSpy },
      ],
    });

    service = TestBed.inject(ReportService);
  });

  // ─── INITIAL STATE ────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('should inject HomeService into the private apiHomeService property', () => {
      expect(service['apiHomeService']).toBe(apiHomeServiceSpy);
    });
  });
});
