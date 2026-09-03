import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { Table } from 'primeng/table';
import { EpisodeselectComponent } from './episodeselect.component';
import { AuthenticationService } from 'src/cm-services/public-api';
import { MidasFunctions } from 'projects/cm-midas-api';
import { SubLevelSecurity } from 'src/cm-model/core';
import moment from 'moment';

describe('EpisodeselectComponent', () => {
  let component: EpisodeselectComponent;
  let fixture: ComponentFixture<EpisodeselectComponent>;
  let mockModalRef: jasmine.SpyObj<BsModalRef>;
  let mockAuthService: jasmine.SpyObj<AuthenticationService>;

  beforeEach(async () => {
    mockModalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    mockAuthService = jasmine.createSpyObj('AuthenticationService', [
      'allowLookupForSecuredEntry',
      'hasFunctionOrWorklistFunctionSecurity',
      'getSubLevelSecurityLevelForFunction',
    ]);
    mockAuthService.allowLookupForSecuredEntry.and.returnValue(false);
    mockAuthService.getSubLevelSecurityLevelForFunction.and.returnValue(SubLevelSecurity.Full);

    // Mock cmFunctions
    (mockAuthService as any).cmFunctions = {
      getViewFunctions: () => [],
      getViewFromEdit: (code: string) => code + 'I',
    };

    await TestBed.configureTestingModule({
      declarations: [EpisodeselectComponent],
      providers: [
        { provide: BsModalRef, useValue: mockModalRef },
        { provide: AuthenticationService, useValue: mockAuthService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(EpisodeselectComponent);
    component = fixture.componentInstance;
    spyOn(component, 'getTableHeight').and.returnValue('250px');
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should select first non-secured episode', () => {
      component.episoderesult = {
        Caption: '',
        FunctionCode: 'CME' as any,
        Episodes: [
          { IsSecured: true, Fields: [] },
          { IsSecured: false, Fields: [] },
        ],
      };
      component.ngOnInit();
      expect(component.selectedepisode).toEqual({ IsSecured: false, Fields: [] });
    });

    it('should set isInquiryMode when function is view', () => {
      (mockAuthService as any).cmFunctions = {
        getViewFunctions: () => ['CMI'],
        getViewFromEdit: (code: string) => code + 'I',
      };
      component.episoderesult = { Caption: '', FunctionCode: 'CMI' as any, Episodes: [] };
      component.ngOnInit();
      expect(component.isInquiryMode).toBeTrue();
    });

    it('should set isQualityReviewMode for QAR', () => {
      component.episoderesult = { Caption: '', FunctionCode: MidasFunctions.QAR, Episodes: [] };
      component.ngOnInit();
      expect(component.isQualityReviewMode).toBeTrue();
    });

    it('should set isQualityReviewMode for QARI', () => {
      component.episoderesult = { Caption: '', FunctionCode: MidasFunctions.QARI, Episodes: [] };
      component.ngOnInit();
      expect(component.isQualityReviewMode).toBeTrue();
    });

    it('should set hideAddButton for QAR', () => {
      component.episoderesult = { Caption: '', FunctionCode: MidasFunctions.QAR, Episodes: [] };
      component.ngOnInit();
      expect(component.hideAddButton).toBeTrue();
    });

    it('should set hideAddButton for the Infection Control IE-SURG picker', () => {
      component.episoderesult = { Caption: '', FunctionCode: 'IE-SURG' as any, Episodes: [] };
      component.ngOnInit();
      expect(component.hideAddButton).toBeTrue();
    });

    it('should not set hideAddButton for a normal episode picker', () => {
      component.episoderesult = { Caption: '', FunctionCode: MidasFunctions.SE, Episodes: [] };
      component.ngOnInit();
      expect(component.hideAddButton).toBeFalse();
    });

    it('should set isConcurrentReviewModule for URE', () => {
      component.episoderesult = { Caption: '', FunctionCode: MidasFunctions.URE, Episodes: [] };
      component.ngOnInit();
      expect(component.isConcurrentReviewModule).toBeTrue();
    });

    it('should set isConcurrentReviewModule for URI', () => {
      component.episoderesult = { Caption: '', FunctionCode: MidasFunctions.URI, Episodes: [] };
      component.ngOnInit();
      expect(component.isConcurrentReviewModule).toBeTrue();
    });

    it('should set padEpisodeNo when both secured and non-secured exist', () => {
      component.episoderesult = {
        Caption: '',
        FunctionCode: 'CME' as any,
        Episodes: [
          { IsSecured: false, Fields: [] },
          { IsSecured: true, Fields: [] },
        ],
      };
      component.ngOnInit();
      expect(component.padEpisodeNo).toBeTrue();
    });

    it('should select first episode for read-only when all secured and allowLookup', () => {
      mockAuthService.allowLookupForSecuredEntry.and.returnValue(true);
      component.episoderesult = {
        Caption: '',
        FunctionCode: 'CME' as any,
        Episodes: [{ IsSecured: true, Fields: [] }],
      };
      component.ngOnInit();
      expect(component.selectedepisode).toBeTruthy();
    });

    it('should skip future concurrent review episodes', () => {
      component.episoderesult = {
        Caption: '',
        FunctionCode: MidasFunctions.URE,
        ColumnHeaders: ['Review Date'],
        Episodes: [
          { IsSecured: false, Fields: [moment().add(5, 'days').format('MM/DD/YYYY')] },
          { IsSecured: false, Fields: [moment().subtract(5, 'days').format('MM/DD/YYYY')] },
        ],
      };
      component.ngOnInit();
      expect(component.selectedepisode).toEqual(component.episoderesult.Episodes[1]);
    });
  });

  describe('displayableEpisodes', () => {
    const episodes = [
      { IsSecured: false, Fields: [] },
      { IsSecured: true, Fields: [] },
    ];

    it('should return all episodes for Full access', () => {
      mockAuthService.getSubLevelSecurityLevelForFunction.and.returnValue(SubLevelSecurity.Full);
      component.episoderesult = { Caption: '', FunctionCode: 'CME' as any, Episodes: episodes };
      component.ngOnInit();
      expect(component.displayableEpisodes).toEqual(episodes);
    });

    it('should return all episodes for EntryView ("episode display, no data access")', () => {
      mockAuthService.getSubLevelSecurityLevelForFunction.and.returnValue(SubLevelSecurity.EntryView);
      component.episoderesult = { Caption: '', FunctionCode: 'CME' as any, Episodes: episodes };
      component.ngOnInit();
      expect(component.displayableEpisodes).toEqual(episodes);
    });

    it('should hide secured episodes for EntryOnly ("episode display blocked")', () => {
      mockAuthService.getSubLevelSecurityLevelForFunction.and.returnValue(SubLevelSecurity.EntryOnly);
      component.episoderesult = { Caption: '', FunctionCode: 'CE' as any, Episodes: episodes };
      component.ngOnInit();
      expect(component.displayableEpisodes).toEqual([episodes[0]]);
    });

    it('should not set padEpisodeNo for EntryOnly even when secured episodes exist', () => {
      mockAuthService.getSubLevelSecurityLevelForFunction.and.returnValue(SubLevelSecurity.EntryOnly);
      component.episoderesult = { Caption: '', FunctionCode: 'CE' as any, Episodes: episodes };
      component.ngOnInit();
      expect(component.padEpisodeNo).toBeFalse();
    });
  });

  describe('close', () => {
    it('should hide the modal', () => {
      component.close();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });
  });

  describe('getHeaderLabel', () => {
    it('should return inquiry label when isQualityReviewMode', () => {
      component.isQualityReviewMode = true;
      component.isInquiryMode = false;
      expect(component.getHeaderLabel()).toBe('Open an existing Event');
    });

    it('should return inquiry label when isInquiryMode', () => {
      component.isQualityReviewMode = false;
      component.isInquiryMode = true;
      expect(component.getHeaderLabel()).toBe('Open an existing Event');
    });

    it('should return entry label when neither', () => {
      component.isQualityReviewMode = false;
      component.isInquiryMode = false;
      expect(component.getHeaderLabel()).toBe('Open an existing Event or add a new Event');
    });

    it('should return inquiry label when the Add button itself is hidden (e.g. IE-SURG)', () => {
      component.isQualityReviewMode = false;
      component.isInquiryMode = false;
      component.hideAddButton = true;
      expect(component.getHeaderLabel()).toBe('Open an existing Event');
    });
  });

  describe('getPatientInfo', () => {
    it('should return patient name', () => {
      component.patient = { Name: 'Doe, John' } as any;
      component.encounter = { StartDate: '01/01/2024' } as any;
      component.isQualityReviewMode = false;

      const result = component.getPatientInfo();

      expect(result).toBe('Doe, John');
      expect(component.encounterLabel).toContain('Encounter Start');
    });

    it('should handle Blocked encounter start date', () => {
      component.patient = { Name: 'Test' } as any;
      component.encounter = { StartDate: 'Blocked' } as any;
      component.isQualityReviewMode = false;

      component.getPatientInfo();

      expect(component.encounterLabel).toBe('');
    });

    it('should handle null encounter start date', () => {
      component.patient = { Name: 'Test' } as any;
      component.encounter = {} as any;
      component.isQualityReviewMode = false;

      component.getPatientInfo();

      expect(component.encounterLabel).toBe('');
    });

    it('should parse TitleText for QM mode with search by QM number', () => {
      component.patient = {} as any;
      component.encounter = {} as any;
      component.isQualityReviewMode = true;
      component.isSearchyByQMNo = true;
      component.episoderesult = {
        Caption: '',
        TitleText: ' - Gold,Monica 12/1/2020 8.00 AM',
      };

      const result = component.getPatientInfo();

      expect(result).toContain('Gold,Monica');
    });

    it('should handle TitleText with minimal data', () => {
      component.patient = {} as any;
      component.encounter = {} as any;
      component.isQualityReviewMode = true;
      component.isSearchyByQMNo = true;
      component.episoderesult = { Caption: '', TitleText: ' - Name' };

      component.getPatientInfo();
    });

    it('should not parse TitleText when not QM search by number', () => {
      component.patient = { Name: 'Test' } as any;
      component.encounter = {} as any;
      component.isQualityReviewMode = true;
      component.isSearchyByQMNo = false;

      const result = component.getPatientInfo();

      expect(result).toBe('Test');
    });
  });

  describe('openEpisode', () => {
    it('should set formResult and hide modal', () => {
      component.selectedepisode = { IsSecured: false } as any;
      component.allowLookup = false;
      component.episoderesult = { Caption: '', FunctionCode: 'CME' as any };

      component.openEpisode();

      expect(component.formResult).toBe(component.selectedepisode);
      expect(mockModalRef.hide).toHaveBeenCalled();
    });

    it('should override function code for secured episode with allowLookup', () => {
      mockAuthService.allowLookupForSecuredEntry.and.returnValue(true);
      (mockAuthService as any).cmFunctions = {
        getViewFunctions: () => [],
        getViewFromEdit: (code: string) => 'CMI',
      };
      component.selectedepisode = { IsSecured: true } as any;
      component.allowLookup = true;
      component.episoderesult = { Caption: '', FunctionCode: 'CME' as any };

      component.openEpisode();

      expect(component.episoderesult.FunctionCode).toBe('CMI');
    });
  });

  describe('newEpisode', () => {
    it('should set formResult to NEW and hide', () => {
      component.newEpisode();
      expect(component.formResult).toBe('NEW');
      expect(mockModalRef.hide).toHaveBeenCalled();
    });
  });

  describe('returnPrivacyStyle', () => {
    it('should return readonlyitem for secured first column with allowLookup', () => {
      component.allowLookup = true;
      expect(component.returnPrivacyStyle(0, true)).toBe('readonlyitem text-nowrap');
    });

    it('should return readonlyitem-content for non-secured when padEpisodeNo', () => {
      component.allowLookup = true;
      component.padEpisodeNo = true;
      expect(component.returnPrivacyStyle(0, false)).toBe('readonlyitem-content text-nowrap');
    });

    it('should return empty string for non-secured without padEpisodeNo', () => {
      component.allowLookup = true;
      component.padEpisodeNo = false;
      expect(component.returnPrivacyStyle(0, false)).toBe('');
    });

    it('should return empty for non-first column', () => {
      component.allowLookup = true;
      expect(component.returnPrivacyStyle(1, true)).toBe('');
    });

    it('should return empty when no allowLookup', () => {
      component.allowLookup = false;
      expect(component.returnPrivacyStyle(0, true)).toBe('');
    });
  });

  describe('returnEpisodeStyle', () => {
    it('should include base class', () => {
      expect(component.returnEpisodeStyle(false, 10)).toContain('episode-table-data');
    });

    it('should include secured class when secured and no lookup', () => {
      component.allowLookup = false;
      expect(component.returnEpisodeStyle(true, 10)).toContain('secured-episode');
    });

    it('should not include secured class when allowLookup', () => {
      component.allowLookup = true;
      expect(component.returnEpisodeStyle(true, 10)).not.toContain('secured-episode');
    });

    it('should include one-episode class when single episode', () => {
      expect(component.returnEpisodeStyle(false, 1)).toContain('one-episode');
    });

    it('should not include one-episode class when multiple episodes', () => {
      expect(component.returnEpisodeStyle(false, 5)).not.toContain('one-episode');
    });

    it('should use default isSecured=false when called without isSecured argument', () => {
      component.allowLookup = false;
      const result = (component as any).returnEpisodeStyle(undefined, 10);
      expect(result).toBe('episode-table-data tooltip-bottom');
      expect(result).not.toContain('secured-episode');
    });
  });

  describe('returnPlacement', () => {
    it('should return right for index 0', () => {
      expect(component.returnPlacement(0)).toBe('right');
    });

    it('should return right for index 1', () => {
      expect(component.returnPlacement(1)).toBe('right');
    });

    it('should return top for index > 1', () => {
      expect(component.returnPlacement(2)).toBe('top');
      expect(component.returnPlacement(10)).toBe('top');
    });
  });

  describe('getEpisodeTooltip', () => {
    it('should return security message when secured and no lookup', () => {
      component.allowLookup = false;
      expect(component.getEpisodeTooltip(true, [])).toBe('No security to open this Event');
    });

    it('should return future review message for concurrent review', () => {
      component.isConcurrentReviewModule = true;
      component.episoderesult = { Caption: '', ColumnHeaders: ['Review Date'] };
      const futureDate = moment().add(5, 'days').format('MM/DD/YYYY');
      expect(component.getEpisodeTooltip(false, [futureDate])).toBe(
        'You may not perform a review with a future review date.'
      );
    });

    it('should return undefined when not secured and not future', () => {
      component.allowLookup = true;
      component.isConcurrentReviewModule = false;
      expect(component.getEpisodeTooltip(false, [])).toBeUndefined();
    });
  });

  describe('episodeIsFutureConcurrentReview', () => {
    it('should return false when not concurrent review module', () => {
      component.isConcurrentReviewModule = false;
      expect(component.episodeIsFutureConcurrentReview(['01/01/2099'])).toBeFalse();
    });

    it('should return true for future date', () => {
      component.isConcurrentReviewModule = true;
      component.episoderesult = { Caption: '', ColumnHeaders: ['Review Date'] };
      const futureDate = moment().add(30, 'days').format('MM/DD/YYYY');
      expect(component.episodeIsFutureConcurrentReview([futureDate])).toBeTrue();
    });

    it('should return false for past date', () => {
      component.isConcurrentReviewModule = true;
      component.episoderesult = { Caption: '', ColumnHeaders: ['Review Date'] };
      const pastDate = moment().subtract(30, 'days').format('MM/DD/YYYY');
      expect(component.episodeIsFutureConcurrentReview([pastDate])).toBeFalse();
    });

    it('should return false for null fields', () => {
      component.isConcurrentReviewModule = true;
      component.episoderesult = { Caption: '', ColumnHeaders: ['Review Date'] };
      expect(component.episodeIsFutureConcurrentReview(null)).toBeFalse();
    });

    it('should return false when episodeDate is empty', () => {
      component.isConcurrentReviewModule = true;
      component.episoderesult = { Caption: '', ColumnHeaders: ['Review Date'] };
      expect(component.episodeIsFutureConcurrentReview([''])).toBeFalse();
    });

    it('should return false when no Review Date column header', () => {
      component.isConcurrentReviewModule = true;
      component.episoderesult = { Caption: '', ColumnHeaders: ['Other'] };
      expect(component.episodeIsFutureConcurrentReview(['01/01/2099'])).toBeFalse();
    });
  });

  describe('getTableHeight', () => {
    it('should return default height when no table wrapper', () => {
      // We spied on this method already, test the original
      (component.getTableHeight as jasmine.Spy).and.callThrough();
      component.episodesTableWrapper = null;
      expect(component.getTableHeight()).toBe('250px');
    });
  });
});
