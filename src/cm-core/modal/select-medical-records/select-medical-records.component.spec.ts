import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { EpisodeLUResultsEpisode, MidasFunctions, PatLUResultsEncounter } from 'projects/cm-midas-api';
import { Table } from 'primeng/table';
import { AuthenticationService } from 'src/cm-services/public-api';
import { SelectMedicalRecordsComponent } from './select-medical-records.component';

/** Convenience: read the synthesized composite key off an episode row. */
const rowKeyOf = (episode: EpisodeLUResultsEpisode): string =>
  (episode as EpisodeLUResultsEpisode & { RowKey?: string }).RowKey;

describe('SelectMedicalRecordsComponent', () => {
  let component: SelectMedicalRecordsComponent;
  let fixture: ComponentFixture<SelectMedicalRecordsComponent>;
  let mockModalRef: jasmine.SpyObj<BsModalRef>;
  let mockAuthService: jasmine.SpyObj<AuthenticationService>;

  beforeEach(async () => {
    mockModalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    mockAuthService = jasmine.createSpyObj('AuthenticationService', ['allowLookupForSecuredEntry']);
    mockAuthService.allowLookupForSecuredEntry.and.returnValue(false);
    (mockAuthService as any).cmFunctions = {
      getViewFromEdit: (code: string) => code + 'I',
    };

    await TestBed.configureTestingModule({
      imports: [SelectMedicalRecordsComponent],
      providers: [
        { provide: BsModalRef, useValue: mockModalRef },
        { provide: AuthenticationService, useValue: mockAuthService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(SelectMedicalRecordsComponent);
    component = fixture.componentInstance;
    spyOn(component, 'getTableHeight').and.returnValue('250px');
    component.episoderesult = { Caption: '' };
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // --- AB#1758142: composite RowKey uniquely identifies each row -------------------------------
  describe('RowKey synthesis (AB#1758142 — unique row selection)', () => {
    it('assigns a composite `${OID}_${FocusOID}` RowKey to every episode', () => {
      component.episoderesult = {
        Caption: '',
        FunctionCode: MidasFunctions.MRE,
        Episodes: [
          { OID: 11, FocusOID: 467, Fields: ['26-227'], IsSecured: false },
          { OID: 5, FocusOID: 38, Fields: ['26-22222222'], IsSecured: false },
          { OID: 11, FocusOID: 2, Fields: ['26-19999'], IsSecured: false },
        ],
      };

      component.ngOnInit();

      const keys = component.episoderesult.Episodes.map(rowKeyOf);
      expect(keys).toEqual(['11_467', '5_38', '11_2']);
    });

    it('produces a UNIQUE key when records share an OID (same episode, different structure)', () => {
      // The bug commit 7f4b7cbf2 guarded against: OID alone collides (both are 11).
      component.episoderesult = {
        Caption: '',
        FunctionCode: MidasFunctions.MRE,
        Episodes: [
          { OID: 11, FocusOID: 467, Fields: [], IsSecured: false },
          { OID: 11, FocusOID: 2, Fields: [], IsSecured: false },
        ],
      };

      component.ngOnInit();

      const keys = component.episoderesult.Episodes.map(rowKeyOf);
      expect(keys[0]).not.toEqual(keys[1]);
      expect(new Set(keys).size).toBe(2);
    });

    it('produces a UNIQUE key when records share a FocusOID (same structure, different record)', () => {
      // The mirror bug reported in AB#1758142: FocusOID alone collides (both are 467).
      component.episoderesult = {
        Caption: '',
        FunctionCode: MidasFunctions.MRE,
        Episodes: [
          { OID: 11, FocusOID: 467, Fields: [], IsSecured: false },
          { OID: 12, FocusOID: 467, Fields: [], IsSecured: false },
        ],
      };

      component.ngOnInit();

      const keys = component.episoderesult.Episodes.map(rowKeyOf);
      expect(keys[0]).not.toEqual(keys[1]);
      expect(new Set(keys).size).toBe(2);
    });

    it('does not throw when there are no episodes', () => {
      component.episoderesult = { Caption: '', FunctionCode: MidasFunctions.MRE, Episodes: [] };
      expect(() => component.ngOnInit()).not.toThrow();
    });

    it('does not throw when Episodes is undefined', () => {
      component.episoderesult = { Caption: '', FunctionCode: MidasFunctions.MRE };
      expect(() => component.ngOnInit()).not.toThrow();
    });
  });

  describe('ngOnInit selection', () => {
    it('pre-selects the first non-secured episode', () => {
      component.episoderesult = {
        Caption: '',
        FunctionCode: MidasFunctions.MRE,
        Episodes: [
          { OID: 1, FocusOID: 10, Fields: [], IsSecured: true },
          { OID: 2, FocusOID: 20, Fields: [], IsSecured: false },
        ],
      };

      component.ngOnInit();

      expect(component.selectedEpisode).toBe(component.episoderesult.Episodes[1]);
    });

    it('sets padEpisodeNo when both secured and non-secured rows exist', () => {
      component.episoderesult = {
        Caption: '',
        FunctionCode: MidasFunctions.MRE,
        Episodes: [
          { OID: 1, FocusOID: 10, Fields: [], IsSecured: false },
          { OID: 2, FocusOID: 20, Fields: [], IsSecured: true },
        ],
      };

      component.ngOnInit();

      expect(component.padEpisodeNo).toBeTrue();
    });

    it('pre-selects the first row when all secured but lookup is allowed', () => {
      mockAuthService.allowLookupForSecuredEntry.and.returnValue(true);
      component.episoderesult = {
        Caption: '',
        FunctionCode: MidasFunctions.MRE,
        Episodes: [{ OID: 1, FocusOID: 10, Fields: [], IsSecured: true }],
      };

      component.ngOnInit();

      expect(component.selectedEpisode).toBe(component.episoderesult.Episodes[0]);
    });

    it('leaves selection null when all secured and lookup is not allowed', () => {
      mockAuthService.allowLookupForSecuredEntry.and.returnValue(false);
      component.episoderesult = {
        Caption: '',
        FunctionCode: MidasFunctions.MRE,
        Episodes: [{ OID: 1, FocusOID: 10, Fields: [], IsSecured: true }],
      };

      component.ngOnInit();

      expect(component.selectedEpisode).toBeNull();
    });
  });

  describe('loadRecord', () => {
    it('does nothing when no episode is selected', () => {
      component.selectedEpisode = null;
      component.loadRecord();
      expect(component.formResult).toBeNull();
      expect(mockModalRef.hide).not.toHaveBeenCalled();
    });

    it('sets formResult to the selected episode and hides the modal', () => {
      const episode = { OID: 3, FocusOID: 30, Fields: [], IsSecured: false } as EpisodeLUResultsEpisode;
      component.selectedEpisode = episode;
      component.allowLookup = false;
      component.episoderesult = { Caption: '', FunctionCode: MidasFunctions.MRE };

      component.loadRecord();

      expect(component.formResult).toBe(episode);
      expect(mockModalRef.hide).toHaveBeenCalled();
    });

    it('downgrades to the inquiry function code for a secured episode when lookup is allowed', () => {
      component.selectedEpisode = { OID: 3, FocusOID: 30, Fields: [], IsSecured: true } as EpisodeLUResultsEpisode;
      component.allowLookup = true;
      component.episoderesult = { Caption: '', FunctionCode: MidasFunctions.MRE };

      component.loadRecord();

      expect(component.episoderesult.FunctionCode).toBe((MidasFunctions.MRE + 'I') as MidasFunctions);
    });
  });

  describe('addRecord', () => {
    it('sets formResult to NEW and hides the modal', () => {
      component.addRecord();
      expect(component.formResult).toBe('NEW');
      expect(mockModalRef.hide).toHaveBeenCalled();
    });
  });

  describe('close', () => {
    it('hides the modal without setting a formResult', () => {
      component.close();
      expect(mockModalRef.hide).toHaveBeenCalled();
      expect(component.formResult).toBeNull();
    });
  });

  describe('returnPrivacyStyle', () => {
    it('returns the read-only class for a secured episode in the first column when lookup is allowed', () => {
      component.allowLookup = true;
      expect(component.returnPrivacyStyle(0, true)).toBe('readonlyitem text-nowrap');
    });

    it('returns the padded class for a non-secured episode when padEpisodeNo is set', () => {
      component.allowLookup = true;
      component.padEpisodeNo = true;
      expect(component.returnPrivacyStyle(0, false)).toBe('readonlyitem-content text-nowrap');
    });

    it('returns an empty string for a non-first column', () => {
      component.allowLookup = true;
      component.padEpisodeNo = true;
      expect(component.returnPrivacyStyle(1, true)).toBe('');
    });

    it('returns an empty string when lookup is not allowed', () => {
      component.allowLookup = false;
      expect(component.returnPrivacyStyle(0, true)).toBe('');
    });

    it('returns an empty string for a non-secured episode when padEpisodeNo is not set', () => {
      component.allowLookup = true;
      component.padEpisodeNo = false;
      expect(component.returnPrivacyStyle(0, false)).toBe('');
    });
  });

  describe('returnEpisodeStyle', () => {
    it('returns the base style for a non-secured episode among many', () => {
      expect(component.returnEpisodeStyle(false, 3)).toBe('episode-table-data tooltip-bottom');
    });

    it('adds secured-episode when secured and lookup is not allowed', () => {
      component.allowLookup = false;
      expect(component.returnEpisodeStyle(true, 3)).toBe('episode-table-data tooltip-bottom secured-episode');
    });

    it('does not add secured-episode when secured but lookup is allowed', () => {
      component.allowLookup = true;
      expect(component.returnEpisodeStyle(true, 3)).toBe('episode-table-data tooltip-bottom');
    });

    it('adds one-episode when there is a single episode', () => {
      component.allowLookup = false;
      expect(component.returnEpisodeStyle(false, 1)).toBe('episode-table-data tooltip-bottom one-episode');
    });

    it('combines secured-episode and one-episode when both apply', () => {
      component.allowLookup = false;
      expect(component.returnEpisodeStyle(true, 1)).toBe(
        'episode-table-data tooltip-bottom secured-episode one-episode'
      );
    });
  });

  describe('getEncounterLabel', () => {
    it('returns the encounter start label when a valid start date is present', () => {
      component.encounter = { StartDate: '2026-01-15' } as PatLUResultsEncounter;
      expect(component.getEncounterLabel()).toBe('- Encounter Start 2026-01-15');
    });

    it('returns an empty string when the start date is blocked', () => {
      component.encounter = { StartDate: '<Blocked>' } as PatLUResultsEncounter;
      expect(component.getEncounterLabel()).toBe('');
    });

    it('returns an empty string when there is no encounter', () => {
      component.encounter = null;
      expect(component.getEncounterLabel()).toBe('');
    });

    it('returns an empty string when the encounter has no start date', () => {
      component.encounter = {} as PatLUResultsEncounter;
      expect(component.getEncounterLabel()).toBe('');
    });
  });

  describe('getTableHeight', () => {
    it('falls back to the default height when the table is not yet rendered', () => {
      (component.getTableHeight as jasmine.Spy).and.callThrough();
      component.recordsTable = undefined;
      expect(component.getTableHeight()).toBe('250px');
    });

    it('derives the height from the parent element, less the 20px offset', () => {
      (component.getTableHeight as jasmine.Spy).and.callThrough();
      component.recordsTable = {
        el: { nativeElement: { parentElement: { clientHeight: 500 } } },
      } as Table;
      expect(component.getTableHeight()).toBe('480px');
    });
  });
});
