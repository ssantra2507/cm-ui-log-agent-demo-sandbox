import { TestBed } from '@angular/core/testing';
import { MidasFunctions } from 'projects/cm-midas-api';
import { of, throwError } from 'rxjs';
import { CoreService } from 'src/cm-services/core/core.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import {
  DraftRow,
  emptyJobQueueState,
  emptyProcessState,
} from 'src/cm-system-management/rule-indicator-processing/models/rule-indicator-processing-tab';
import {
  CONFIRM_DELETE_MESSAGE,
  DELETE_CALLOUTS,
  DELETE_FOCUS_NOTE,
  ripDefaultScheduleHint,
  RIP_HINT_INDICATOR_TYPES,
  RIP_HINT_MONTHS_BACK,
  RIP_HINT_PROFILE_EXPANSION,
  RIP_HINT_REFERENCE_DATE_INDICATORS,
  RIP_HINT_REFERENCE_DATE_RULES,
  RIP_NOTE_FOCUS_PAIRING,
  RIP_NOTE_FOCUS_STUDY_RULES,
  runTonightCaveat,
  confirmStartJobMessage,
  confirmStopMessage,
} from 'src/cm-system-management/rule-indicator-processing/models/rule-indicator-processing.constants';
import { RuleIndicatorProcessingApiService, SmarTrackProcessing } from './rule-indicator-processing-api.service';
import {
  dictionaryEnumKeyFor,
  LOOKUP_SPECS,
  RuleIndicatorProcessingService,
  termDictionaryBindingFor,
} from './rule-indicator-processing.service';
import { unwrapTextResult } from './worklist-rule-definition-api.service';

const t = (oid: number, name = `T${oid}`) => ({ OID: oid, Code: `C${oid}`, Name: name });
const dated = (oid: number, start: string, end: string): DraftRow => ({ term: t(oid), start, end, monthsBack: '' });
const scheduled = (oid: number, monthsBack: string): DraftRow => ({ term: t(oid), start: '', end: '', monthsBack });

describe('RuleIndicatorProcessingService', () => {
  let service: RuleIndicatorProcessingService;
  let api: jasmine.SpyObj<RuleIndicatorProcessingApiService>;
  let core: jasmine.SpyObj<CoreService>;
  let dictionaryService: jasmine.SpyObj<DictionaryService>;

  const fresh = (): SmarTrackProcessing => ({
    Worklists: [{ Worklist: { OID: 1, Name: 'W1' }, StartDate: '1/5/2026', EndDate: '1/31/2026' }],
    Focus: [{ Focus: { OID: 2, Name: 'F2' }, StartDate: '02/01/2026', EndDate: '02/28/2026' }],
    PatTrack: [{ PatTrack: { OID: 3, Name: 'P3' }, StartDate: '03/01/2026', EndDate: '03/31/2026' }],
    Indicators: [{ Indicator: { OID: 4, Name: 'I4' }, StartDate: '01/2026', EndDate: '03/2026' }],
    Profiles: [{ Profile: { OID: 5, Name: 'Pr5' }, StartDate: '01/2026', EndDate: '02/2026' }],
    ScheduledDailyIndicators: [{ Indicator: { OID: 6 }, MonthsBack: 0 }],
    ScheduledDailyProfiles: [{ Profile: { OID: 7 }, MonthsBack: 2 }],
    ScheduledWeeklyIndicators: [{ Indicator: { OID: 8 }, MonthsBack: 3 }],
    ScheduledWeeklyProfiles: [{ Profile: { OID: 9 }, MonthsBack: 6 }],
    IndTrack: [{ IndTrack: { OID: 10 }, StartDate: '01/2025', EndDate: '02/2025' }],
  });

  beforeEach(() => {
    api = jasmine.createSpyObj('RuleIndicatorProcessingApiService', [
      'lookupSet',
      'loadRules',
      'process',
      'deleteItems',
      'startJob',
      'status',
      'stopJob',
      'checkReferenceDate',
      'checkSystemIndicator',
      'ruleDetail',
    ]);
    core = jasmine.createSpyObj('CoreService', ['getSiteParameter']);
    dictionaryService = jasmine.createSpyObj('DictionaryService', ['getDictionary']);
    TestBed.configureTestingModule({
      providers: [
        RuleIndicatorProcessingService,
        { provide: RuleIndicatorProcessingApiService, useValue: api },
        { provide: CoreService, useValue: core },
        { provide: DictionaryService, useValue: dictionaryService },
      ],
    });
    service = TestBed.inject(RuleIndicatorProcessingService);
  });

  describe('LOOKUP_SPECS (CF-015 — the legacy record, never the label)', () => {
    it('matches the legacy dictionary / filter table', () => {
      expect(LOOKUP_SPECS['process.Worklists.0']).toEqual({ dictionary: 'WorklistRules' });
      expect(LOOKUP_SPECS['process.Focus.0']).toEqual({ dictionary: 'FocusRules' });
      expect(LOOKUP_SPECS['process.PatientTracking.0']).toEqual({ dictionary: 'PatientTrackingRules' });
      expect(LOOKUP_SPECS['process.IndicatorBased.0']).toEqual({ dictionary: 'MonitorIndicatorRules' });
      expect(LOOKUP_SPECS['process.IndicatorSummaries.0']).toEqual({
        dictionary: 'SmarTrackRules_136',
        filter: 'SmarTrackProcessingIndicator',
      });
      expect(LOOKUP_SPECS['process.IndicatorSummaries.1']).toEqual({ dictionary: 'IndicatorProfiles_137' });
      expect(LOOKUP_SPECS['queue.Worklists.0']).toEqual({ dictionary: 'WorklistRules' });
      expect(LOOKUP_SPECS['queue.Focus.0']).toEqual({ dictionary: 'SmarTrackRules_136', filter: 'SmarTrackProcessingFocus' });
      expect(LOOKUP_SPECS['queue.PatientTracking.0']).toEqual({
        dictionary: 'SmarTrackRules_136',
        filter: 'SmarTrackProcessingPatientTrack',
      });
      expect(LOOKUP_SPECS['queue.IndicatorBased.0']).toEqual({ dictionary: 'MonitorIndicatorRules' });
      for (const option of ['RunTonight', 'ScheduleDaily', 'ScheduleWeekly'] as const) {
        expect(LOOKUP_SPECS[`queue.${option}.0`]).toEqual({ dictionary: 'SmarTrackRules_136', filter: 'SmarTrackProcessingIndicator' });
        expect(LOOKUP_SPECS[`queue.${option}.1`]).toEqual({ dictionary: 'IndicatorProfiles_137' });
      }
      // Delete Entries is STPW-only (legacy removes the tab entirely for STP), so every delete.* lookup
      // also carries FunctionCode: STPW on top of its dictionary/filter.
      expect(LOOKUP_SPECS['delete.Worklists.0']).toEqual({
        dictionary: 'SmarTrackRules_136',
        filter: 'SmarTrackProcessingWorklist',
        functionCode: MidasFunctions.STPW,
      });
      expect(LOOKUP_SPECS['delete.Focus.0']).toEqual({
        dictionary: 'SmarTrackRules_136',
        filter: 'SmarTrackProcessingFocus',
        functionCode: MidasFunctions.STPW,
      });
      expect(LOOKUP_SPECS['delete.PatientTracking.0']).toEqual({
        dictionary: 'SmarTrackRules_136',
        filter: 'SmarTrackProcessingPatientTrack',
        functionCode: MidasFunctions.STPW,
      });
      // T0.12b
      expect(LOOKUP_SPECS['delete.IndicatorBased.0']).toEqual({
        dictionary: 'MonitorIndicatorRules',
        functionCode: MidasFunctions.STPW,
      });
    });
  });

  describe('dictionaryEnumKeyFor / termDictionaryBindingFor (the term cell\'s live cm-dictionary search)', () => {
    it('resolves the four session-scoped dictionaries to their own DictionaryEnum key', () => {
      expect(dictionaryEnumKeyFor('WorklistRules')).toBe('WorklistRules');
      expect(dictionaryEnumKeyFor('FocusRules')).toBe('FocusRules');
      expect(dictionaryEnumKeyFor('PatientTrackingRules')).toBe('PatientTrackingRules');
      expect(dictionaryEnumKeyFor('MonitorIndicatorRules')).toBe('MonitorIndicatorRules');
    });

    it('resolves the suffixed dictionaries to their differently-named DictionaryEnum key', () => {
      expect(dictionaryEnumKeyFor('SmarTrackRules_136')).toBe('SmarTrackRules');
      expect(dictionaryEnumKeyFor('IndicatorProfiles_137')).toBe('IndicatorProfiles');
    });

    it('returns null for a Dictionary value with no DictionaryEnum member at all', () => {
      expect(dictionaryEnumKeyFor('None')).toBeNull();
    });

    it('builds the binding cm-dictionary needs from a plain LOOKUP_SPECS entry', () => {
      expect(termDictionaryBindingFor('process.Worklists.0')).toEqual({ dictionaryKey: 'WorklistRules' });
    });

    it('carries the filter through for a filtered LOOKUP_SPECS entry', () => {
      expect(termDictionaryBindingFor('queue.Focus.0')).toEqual({
        dictionaryKey: 'SmarTrackRules',
        filter: 'SmarTrackProcessingFocus',
      });
    });

    it('carries the functionCode through for a Delete Entries entry (STPW)', () => {
      expect(termDictionaryBindingFor('delete.Worklists.0')).toEqual({
        dictionaryKey: 'SmarTrackRules',
        filter: 'SmarTrackProcessingWorklist',
        functionCode: MidasFunctions.STPW,
      });
    });
  });

  describe('toProcessPayload (only the selected option, D-15)', () => {
    it('Indicator Summaries → STP, Indicators + Profiles, one IndProfRunFlag, IndTrackRunFlag LATER, no worklist keys', () => {
      const state = emptyProcessState('IndicatorSummaries');
      state.indicatorRows = [dated(4, '01/2026', '03/2026')];
      state.profileRows = [dated(5, '02/2026', '02/2026')];
      state.rowsByOption.Worklists = [dated(1, '01/01/2026', '01/31/2026')];
      const { Processing, FunctionCode } = service.toProcessPayload(state);
      expect(FunctionCode).toBe(MidasFunctions.STP);
      expect(Processing.ProcessModify).toBe('PROCESS');
      expect(Processing.IndProfRunFlag).toBe('LATER');
      expect(Processing.IndTrackRunFlag).toBe('LATER');
      expect(Processing.Indicators).toEqual([{ Indicator: jasmine.objectContaining({ OID: 4 }), StartDate: '01/2026', EndDate: '03/2026' }]);
      expect(Processing.Profiles.length).toBe(1);
      expect(Processing.Worklists).toBeUndefined();
      expect(Processing.WorklistRunFlag).toBeUndefined();
      expect(Processing.RemoveExistingEntries).toBeFalse();
    });

    it('Indicator-based → Worklists[] with WorklistRunFlag NOW, STPW, months unchanged (T0.2)', () => {
      const state = emptyProcessState('IndicatorBased');
      state.runModeByOption.IndicatorBased = 'LATER';
      state.rowsByOption.IndicatorBased = [dated(11, '01/2026', '02/2026')];
      const { Processing, FunctionCode } = service.toProcessPayload(state);
      expect(FunctionCode).toBe(MidasFunctions.STPW);
      expect(Processing.WorklistRunFlag).toBe('NOW');
      expect(Processing.Worklists).toEqual([{ Worklist: jasmine.objectContaining({ OID: 11 }), StartDate: '01/2026', EndDate: '02/2026' }]);
      expect(Processing.Indicators).toBeUndefined();
    });

    it('Focus Now → FocusRunFlag NOW, the other worklist flags LATER, only Focus[]', () => {
      const state = emptyProcessState('Focus');
      state.runModeByOption.Focus = 'NOW';
      state.rowsByOption.Focus = [dated(2, '02/01/2026', '02/28/2026')];
      state.rowsByOption.Worklists = [dated(1, '01/01/2026', '01/31/2026')];
      const { Processing } = service.toProcessPayload(state);
      expect(Processing.FocusRunFlag).toBe('NOW');
      expect(Processing.WorklistRunFlag).toBe('LATER');
      expect(Processing.PatTrackRunFlag).toBe('LATER');
      expect(Processing.Focus.length).toBe(1);
      expect(Processing.Worklists).toBeUndefined();
    });

    it('defaults worklist types to Tonight (T0.1) and passes far-past / far-future dates through (BR-1)', () => {
      const state = emptyProcessState('Worklists');
      state.rowsByOption.Worklists = [dated(1, '01/01/1990', '12/31/2099')];
      const { Processing } = service.toProcessPayload(state);
      expect(Processing.WorklistRunFlag).toBe('LATER');
      expect(Processing.Worklists[0].StartDate).toBe('01/01/1990');
      expect(Processing.Worklists[0].EndDate).toBe('12/31/2099');
    });
  });

  describe('toSectionProcessPayload (D-63 — every option of a section at once)', () => {
    it('INDICATORS section → STP, Indicators + Profiles, independent of selectedOption', () => {
      const state = emptyProcessState('Worklists');
      state.indicatorRows = [dated(4, '01/2026', '03/2026')];
      state.profileRows = [dated(5, '02/2026', '02/2026')];
      state.runModeByOption.IndicatorSummaries = 'NOW';
      const { Processing, FunctionCode } = service.toSectionProcessPayload(state, 'Indicators');
      expect(FunctionCode).toBe(MidasFunctions.STP);
      expect(Processing.IndProfRunFlag).toBe('NOW');
      expect(Processing.IndTrackRunFlag).toBe('LATER');
      expect(Processing.Indicators).toEqual([{ Indicator: jasmine.objectContaining({ OID: 4 }), StartDate: '01/2026', EndDate: '03/2026' }]);
      expect(Processing.Profiles.length).toBe(1);
      expect(Processing.Worklists).toBeUndefined();
    });

    it('WORKLIST RULES section → STPW, merges Worklists / Focus / Patient Tracking / Indicator-based into one payload', () => {
      const state = emptyProcessState('Worklists');
      state.rowsByOption.Worklists = [dated(1, '01/01/2026', '01/31/2026')];
      state.rowsByOption.Focus = [dated(2, '02/01/2026', '02/28/2026')];
      state.rowsByOption.PatientTracking = [dated(3, '03/01/2026', '03/31/2026')];
      state.rowsByOption.IndicatorBased = [dated(11, '04/2026', '05/2026')];
      state.runModeByOption.Focus = 'NOW';
      state.runModeByOption.PatientTracking = 'LATER';
      const { Processing, FunctionCode } = service.toSectionProcessPayload(state, 'WorklistRules');
      expect(FunctionCode).toBe(MidasFunctions.STPW);
      // Worklists and Indicator-based both ride the one Worklists[] field (same precedent as toProcessPayload).
      expect(Processing.Worklists.map((w) => w.Worklist.OID)).toEqual([1, 11]);
      expect(Processing.Focus).toEqual([{ Focus: jasmine.objectContaining({ OID: 2 }), StartDate: '02/01/2026', EndDate: '02/28/2026' }]);
      expect(Processing.PatTrack).toEqual([{ PatTrack: jasmine.objectContaining({ OID: 3 }), StartDate: '03/01/2026', EndDate: '03/31/2026' }]);
      expect(Processing.FocusRunFlag).toBe('NOW');
      expect(Processing.PatTrackRunFlag).toBe('LATER');
      expect(Processing.Indicators).toBeUndefined();
      expect(Processing.Profiles).toBeUndefined();
    });

    it('Indicator-based rows force WorklistRunFlag NOW even when Worklists itself has its own LATER rows', () => {
      const state = emptyProcessState('Worklists');
      state.rowsByOption.Worklists = [dated(1, '01/01/2026', '01/31/2026')];
      state.rowsByOption.IndicatorBased = [dated(11, '04/2026', '05/2026')];
      state.runModeByOption.Worklists = 'LATER';
      const { Processing } = service.toSectionProcessPayload(state, 'WorklistRules');
      expect(Processing.WorklistRunFlag).toBe('NOW');
    });

    it("Worklists' own Run choice governs the combined array whenever Indicator-based is empty", () => {
      const state = emptyProcessState('Worklists');
      state.rowsByOption.Worklists = [dated(1, '01/01/2026', '01/31/2026')];
      state.runModeByOption.Worklists = 'NOW';
      const { Processing } = service.toSectionProcessPayload(state, 'WorklistRules');
      expect(Processing.WorklistRunFlag).toBe('NOW');
    });

    it('an empty section produces empty lists and the default LATER flags, with no error', () => {
      const state = emptyProcessState('Worklists');
      const { Processing, FunctionCode } = service.toSectionProcessPayload(state, 'WorklistRules');
      expect(FunctionCode).toBe(MidasFunctions.STPW);
      expect(Processing.Worklists).toEqual([]);
      expect(Processing.Focus).toEqual([]);
      expect(Processing.PatTrack).toEqual([]);
      expect(Processing.WorklistRunFlag).toBe('LATER');
      expect(Processing.FocusRunFlag).toBe('LATER');
      expect(Processing.PatTrackRunFlag).toBe('LATER');
    });
  });

  describe('toModifyPayload (full queue, edited options merged)', () => {
    it('editing Focus only keeps every other list verbatim and every flag LATER', () => {
      const queue = fresh();
      const state = emptyJobQueueState('Focus');
      state.editedOptions = ['Focus'];
      state.draftsByOption.Focus = { primary: [dated(20, '04/01/2026', '04/30/2026')], secondary: [] };
      const { Processing, FunctionCode } = service.toModifyPayload(queue, state);
      expect(FunctionCode).toBe(MidasFunctions.STPW);
      expect(Processing.ProcessModify).toBe('MODIFY');
      for (const flag of ['IndProfRunFlag', 'IndTrackRunFlag', 'WorklistRunFlag', 'FocusRunFlag', 'PatTrackRunFlag'] as const) {
        expect(Processing[flag]).toBe('LATER');
      }
      expect(Processing.Focus).toEqual([{ Focus: jasmine.objectContaining({ OID: 20 }), StartDate: '04/01/2026', EndDate: '04/30/2026' }]);
      expect(Processing.Worklists).toEqual(queue.Worklists);
      expect(Processing.PatTrack).toEqual(queue.PatTrack);
      expect(Processing.Indicators).toEqual(queue.Indicators);
      expect(Processing.Profiles).toEqual(queue.Profiles);
      expect(Processing.ScheduledDailyIndicators).toEqual(queue.ScheduledDailyIndicators);
      expect(Processing.ScheduledDailyProfiles).toEqual(queue.ScheduledDailyProfiles);
      expect(Processing.ScheduledWeeklyIndicators).toEqual(queue.ScheduledWeeklyIndicators);
      expect(Processing.ScheduledWeeklyProfiles).toEqual(queue.ScheduledWeeklyProfiles);
      // Deep compare #14: the never-shown IndTrack[] is preserved.
      expect(Processing.IndTrack).toEqual(queue.IndTrack);
    });

    it('an INDICATORS edit sends STP and Months Back as integers (0 kept)', () => {
      const state = emptyJobQueueState('ScheduleWeekly');
      state.editedOptions = ['ScheduleWeekly'];
      state.draftsByOption.ScheduleWeekly = { primary: [scheduled(30, '0')], secondary: [scheduled(31, '12')] };
      const { Processing, FunctionCode } = service.toModifyPayload(fresh(), state);
      expect(FunctionCode).toBe(MidasFunctions.STP);
      expect(Processing.ScheduledWeeklyIndicators).toEqual([{ Indicator: jasmine.objectContaining({ OID: 30 }), MonthsBack: 0 }]);
      expect(Processing.ScheduledWeeklyProfiles).toEqual([{ Profile: jasmine.objectContaining({ OID: 31 }), MonthsBack: 12 }]);
    });

    it('Run Tonight edits replace Indicators[] and Profiles[] together', () => {
      const state = emptyJobQueueState('RunTonight');
      state.editedOptions = ['RunTonight'];
      state.draftsByOption.RunTonight = { primary: [], secondary: [dated(40, '05/2026', '06/2026')] };
      const { Processing } = service.toModifyPayload(fresh(), state);
      expect(Processing.Indicators).toEqual([]);
      expect(Processing.Profiles.length).toBe(1);
    });

    it('Indicator-based drafts are appended to the queued Worklists[]', () => {
      const queue = fresh();
      const state = emptyJobQueueState('IndicatorBased');
      state.editedOptions = ['IndicatorBased'];
      state.draftsByOption.IndicatorBased = { primary: [dated(50, '01/2026', '01/2026')], secondary: [] };
      const { Processing } = service.toModifyPayload(queue, state);
      expect(Processing.Worklists.length).toBe(2);
      expect(Processing.Worklists[0]).toEqual(queue.Worklists[0]);
      expect(Processing.Worklists[1].Worklist.OID).toBe(50);
    });

    it('tolerates a server queue with omitted (null) lists', () => {
      const state = emptyJobQueueState('Focus');
      state.editedOptions = ['Focus'];
      state.draftsByOption.Focus = { primary: [], secondary: [] };
      const { Processing } = service.toModifyPayload({}, state);
      expect(Processing.Worklists).toEqual([]);
      expect(Processing.IndTrack).toEqual([]);
    });
  });

  describe('toDeletePayload / toStartJobPayload', () => {
    it('maps DeleteOption DW / DF / DP; Indicator-based is DW (T0.12b)', () => {
      expect(service.toDeletePayload('Worklists', [t(1)]).DeleteOption).toBe('DW');
      expect(service.toDeletePayload('IndicatorBased', [t(1)]).DeleteOption).toBe('DW');
      expect(service.toDeletePayload('Focus', [t(1)]).DeleteOption).toBe('DF');
      expect(service.toDeletePayload('PatientTracking', [t(1)]).DeleteOption).toBe('DP');
      expect(service.toDeletePayload('Focus', [t(9)]).DeleteItems).toEqual([{ Item: jasmine.objectContaining({ OID: 9 }) }]);
    });

    it('Daily sends no months back; Weekly sends the field', () => {
      expect(service.toStartJobPayload({ jobType: 'D', monthsBack: '5', monthsBackSubmitted: false })).toEqual({
        StartOption: 'D',
        StartMonthsBack: '',
      });
      expect(service.toStartJobPayload({ jobType: 'W', monthsBack: ' 4 ', monthsBackSubmitted: false })).toEqual({
        StartOption: 'W',
        StartMonthsBack: '4',
      });
    });
  });

  describe('queueToDraft (BR-2 server order) / isQueuedForTonight (BR-10)', () => {
    it('keeps server order and the server strings unchanged', () => {
      const queue: SmarTrackProcessing = {
        Worklists: [
          { Worklist: { OID: 2, Name: 'B' }, StartDate: '1/5/2026', EndDate: '1/6/2026' },
          { Worklist: { OID: 1, Name: 'A' }, StartDate: '02/01/2026', EndDate: '02/02/2026' },
        ],
      };
      const draft = service.queueToDraft(queue, 'Worklists');
      expect(draft.primary.map((r) => r.term.Name)).toEqual(['B', 'A']);
      expect(draft.primary[0].start).toBe('1/5/2026');
    });

    it('maps schedule lists with Months Back as text, 0 included', () => {
      const draft = service.queueToDraft(fresh(), 'ScheduleDaily');
      expect(draft.primary[0].monthsBack).toBe('0');
      expect(draft.secondary[0].monthsBack).toBe('2');
    });

    it('starts the Indicator-based Modify view empty', () => {
      expect(service.queueToDraft(fresh(), 'IndicatorBased').primary).toEqual([]);
    });

    it('detects an indicator / profile already queued for Run Tonight', () => {
      expect(service.isQueuedForTonight(4, fresh())).toBeTrue();
      expect(service.isQueuedForTonight(5, fresh(), true)).toBeTrue();
      expect(service.isQueuedForTonight(99, fresh())).toBeFalse();
      expect(service.isQueuedForTonight(4, null)).toBeFalse();
    });
  });

  describe('loadTermDictData (the term cell\'s own cm-dictionarylocal preload)', () => {
    it('fetches the LOOKUP_SPECS dictionary/filter for the key, with the 5000 PageSize convention', () => {
      dictionaryService.getDictionary.and.returnValue(of({ Title: '', Results: [t(1)], ColumnHeaders: ['Name'], PageCount: 1 }));
      let result: { Results?: { Results?: unknown } } | undefined;
      service.loadTermDictData('process.Worklists.0').subscribe((r) => (result = r));
      expect(dictionaryService.getDictionary).toHaveBeenCalledWith(
        'WorklistRules',
        { Filter: undefined, FunctionCode: undefined, PageSize: 5000 },
        false
      );
      expect(result?.Results?.Results).toEqual([t(1)]);
    });

    it('passes the filter through for a filtered LOOKUP_SPECS entry', () => {
      dictionaryService.getDictionary.and.returnValue(of({ Title: '', Results: [], ColumnHeaders: [], PageCount: 1 }));
      service.loadTermDictData('queue.Focus.0').subscribe();
      expect(dictionaryService.getDictionary).toHaveBeenCalledWith(
        'SmarTrackRules_136',
        { Filter: 'SmarTrackProcessingFocus', FunctionCode: undefined, PageSize: 5000 },
        false
      );
    });

    it('passes the functionCode through for a delete.* LOOKUP_SPECS entry (STPW-only tab)', () => {
      dictionaryService.getDictionary.and.returnValue(of({ Title: '', Results: [], ColumnHeaders: [], PageCount: 1 }));
      service.loadTermDictData('delete.Worklists.0').subscribe();
      expect(dictionaryService.getDictionary).toHaveBeenCalledWith(
        'SmarTrackRules_136',
        { Filter: 'SmarTrackProcessingWorklist', FunctionCode: MidasFunctions.STPW, PageSize: 5000 },
        false
      );
    });

    it('never calls the server for an emptyLookup key (Modify Indicator-based Rules)', () => {
      let result: { Results?: { Results?: unknown[] } } | undefined;
      service.loadTermDictData('queue.IndicatorBased.0', true).subscribe((r) => (result = r));
      expect(dictionaryService.getDictionary).not.toHaveBeenCalled();
      expect(result?.Results?.Results).toEqual([]);
    });

    it('resolves to an empty result rather than erroring when the fetch fails', () => {
      dictionaryService.getDictionary.and.returnValue(throwError(() => new Error('boom')));
      let result: { Results?: { Results?: unknown[] } } | undefined;
      service.loadTermDictData('process.Focus.0').subscribe((r) => (result = r));
      expect(result?.Results?.Results).toEqual([]);
    });

    it('caches by key — a second call for the same key does not re-fetch', () => {
      dictionaryService.getDictionary.and.returnValue(of({ Title: '', Results: [t(1)], ColumnHeaders: [], PageCount: 1 }));
      service.loadTermDictData('process.Worklists.0').subscribe();
      service.loadTermDictData('process.Worklists.0').subscribe();
      expect(dictionaryService.getDictionary).toHaveBeenCalledTimes(1);
    });

    it('fetches again after clearCaches()', () => {
      dictionaryService.getDictionary.and.returnValue(of({ Title: '', Results: [], ColumnHeaders: [], PageCount: 1 }));
      service.loadTermDictData('process.Worklists.0').subscribe();
      service.clearCaches();
      service.loadTermDictData('process.Worklists.0').subscribe();
      expect(dictionaryService.getDictionary).toHaveBeenCalledTimes(2);
    });
  });

  describe('caches', () => {
    it('ruleDetail reuses one request per OID until clearCaches()', () => {
      api.ruleDetail.and.returnValue(of({ OID: 1, Name: 'Rule' }));
      service.ruleDetail(1).subscribe();
      service.ruleDetail(1).subscribe();
      expect(api.ruleDetail).toHaveBeenCalledTimes(1);
      service.clearCaches();
      service.ruleDetail(1).subscribe();
      expect(api.ruleDetail).toHaveBeenCalledTimes(2);
    });

    it('does not cache a failed rule read', () => {
      api.ruleDetail.and.returnValue(throwError(() => new Error('x')));
      service.ruleDetail(2).subscribe({ error: () => undefined });
      service.ruleDetail(2).subscribe({ error: () => undefined });
      expect(api.ruleDetail).toHaveBeenCalledTimes(2);
    });

    it('lookupSet runs once per page visit and swallows a failure', () => {
      api.lookupSet.and.returnValue(throwError(() => new Error('down')));
      let result: boolean | undefined;
      service.lookupSet().subscribe((r) => (result = r));
      service.lookupSet().subscribe();
      expect(result).toBeFalse();
      expect(api.lookupSet).toHaveBeenCalledTimes(1);
    });

    it('months to refresh weekly: "" and "0" fall back to 3 (legacy L3579-3583)', () => {
      core.getSiteParameter.and.returnValue(of('0'));
      service.loadMonthsToRefreshWeekly().subscribe();
      expect(service.monthsToRefreshWeekly()).toBe('3');
      service.clearCaches();
      core.getSiteParameter.and.returnValue(of('6'));
      service.loadMonthsToRefreshWeekly().subscribe();
      expect(service.monthsToRefreshWeekly()).toBe('6');
    });

    it('months to refresh weekly is null when the parameter cannot be read (BR-8 hint hidden)', () => {
      core.getSiteParameter.and.returnValue(throwError(() => new Error('x')));
      service.loadMonthsToRefreshWeekly().subscribe();
      expect(service.monthsToRefreshWeekly()).toBeNull();
    });
  });

  describe('text endpoints', () => {
    it('unwrapTextResult accepts text/plain and JSON-quoted bodies', () => {
      expect(unwrapTextResult('3 entries deleted')).toBe('3 entries deleted');
      expect(unwrapTextResult('"3 entries deleted"')).toBe('3 entries deleted');
      expect(unwrapTextResult(null)).toBe('');
      expect(unwrapTextResult('')).toBe('');
    });
  });

  describe('help-derived copy (T0.20, verbatim)', () => {
    it('ships every BR hint and note as specified', () => {
      expect(RIP_HINT_REFERENCE_DATE_RULES).toBe('Dates are applied to the Reference Date defined in each rule.');
      expect(RIP_HINT_REFERENCE_DATE_INDICATORS).toBe('Months are applied to the Reference Date defined in each indicator.');
      expect(RIP_HINT_INDICATOR_TYPES).toBe('Counts, Sums, Rates and Days at Risk indicators.');
      expect(RIP_HINT_PROFILE_EXPANSION).toBe(
        "Processing a profile processes all of its indicators; you don't need to add them individually."
      );
      expect(RIP_HINT_MONTHS_BACK).toContain('0 = current month only.');
      expect(RIP_NOTE_FOCUS_PAIRING).toBe(
        'If you are collecting retrospective data, also process the Worklist Rule built with this Focus Rule.'
      );
      expect(RIP_NOTE_FOCUS_STUDY_RULES).toContain('Rules in Focus Studies or User Fields can delete data.');
      expect(ripDefaultScheduleHint('3')).toBe(
        'By default, all indicators run weekly for the prior 3 months. Indicators not listed under Run Tonight, Schedule Daily or Schedule Weekly follow the system defaults and site parameters.'
      );
      expect(runTonightCaveat('X')).toContain('is already queued to run tonight for all records.');
      expect(DELETE_FOCUS_NOTE).toBe(
        'Note: For each focus rule selected, all entries in the focus which were created by the rule but have no data entered will be deleted.'
      );
      expect(DELETE_CALLOUTS.Worklists).toContain('Hospital Case Management or Community Case Management are not deleted');
      expect(CONFIRM_DELETE_MESSAGE).not.toContain('cannot be undone');
      expect(confirmStartJobMessage('W')).toContain('This processes everything in the job queue, including items set to Run Tonight');
      expect(confirmStopMessage('WEEKLYUPDATE')).toContain('Are you sure you want to stop WEEKLYUPDATE?');
    });
  });
});
