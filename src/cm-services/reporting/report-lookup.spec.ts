import { MidasFunctions } from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { episodeLabelFor, reportLookupFunction } from './report-lookup';

describe('report-lookup', () => {
  describe('reportLookupFunction (legacy PatientLookup.SetupReportingConfig)', () => {
    const build = (functionCode: string, isEpisodeLevel: boolean, isPatientLevel: boolean, allowNonPatient = false) =>
      reportLookupFunction({
        functionCode: functionCode as MidasFunctions,
        isEpisodeLevel,
        isPatientLevel,
        host: 'ReporTrack',
        allowNonPatient,
      });

    it('titles an episode-level function "Episode lookup - <host>" and follows the function definition', () => {
      const fn = build('RE', true, false);
      expect(fn.LookupOptions.Title).toBe('Episode lookup - ReporTrack');
      expect(fn.LookupOptions.TitleHost).toBe('ReporTrack');
      expect(fn.ClickAction).toBe('reportEpisodeLookup');
      expect(fn.DisplayName).toBe('Encounter');
      expect(fn.LookupOptions.FormLevel).toBe('Encounter');
      expect(fn.LookupOptions.ReadOnly).toBeTrue();
      expect(fn.LookupOptions.HideOptionOnlyFieldsWithData).toBeTrue();
    });

    it('titles an encounter-level function "Encounter lookup"', () => {
      const fn = build('EE', false, false);
      expect(fn.LookupOptions.Title).toBe('Encounter lookup - ReporTrack');
      expect(fn.ClickAction).toBe('reportEncounterLookup');
    });

    it('titles a patient-level function "Patient lookup" at patient form level', () => {
      const fn = build('REG', false, true);
      expect(fn.LookupOptions.Title).toBe('Patient lookup - ReporTrack');
      expect(fn.DisplayName).toBe('Patient');
      expect(fn.LookupOptions.FormLevel).toBe('Patient');
    });

    it('names the User Report Processing host', () => {
      const fn = reportLookupFunction({
        functionCode: 'RE' as MidasFunctions,
        isEpisodeLevel: true,
        isPatientLevel: false,
        host: 'User Report Processing',
      });
      expect(fn.LookupOptions.Title).toBe('Episode lookup - User Report Processing');
      expect(fn.LookupOptions.TitleHost).toBe('User Report Processing');
    });

    it('keeps the legacy re-mapped levels (URE/FEE/CDIE as Encounter, FPE as Patient) without following the definition', () => {
      ['URE', 'FEE', 'CDIE'].forEach((code) => {
        const fn = build(code, true, false);
        expect(fn.LookupOptions.Title).withContext(code).toBe('Encounter lookup - ReporTrack');
        expect(fn.LookupOptions.TitleHost).withContext(code).toBeUndefined();
      });
      const fpe = build('FPE', true, false);
      expect(fpe.LookupOptions.Title).toBe('Patient lookup - ReporTrack');
      expect(fpe.LookupOptions.TitleHost).toBeUndefined();
    });

    it('does not follow the definition for the prompt-field lookups (CMDL)', () => {
      expect(build('CMDL', false, true).LookupOptions.TitleHost).toBeUndefined();
      expect(build('CMDL', false, false).LookupOptions.Title).toBe('Encounter lookup - ReporTrack');
    });

    it('offers the function Non-Patient dictionary only when asked', () => {
      expect(build('RE', true, false, true).LookupOptions.NonPatientDictionary).toBe(DictionaryEnum.NonPatientRiskMgmt);
      expect(build('RE', true, false).LookupOptions.NonPatientDictionary).toBeUndefined();
    });

    it('offers no Non-Patient dictionary for a function without one', () => {
      expect(build('EE', false, false, true).LookupOptions.NonPatientDictionary).toBeUndefined();
    });
  });

  describe('episodeLabelFor (legacy LetterEpisodes.FormDataLoad)', () => {
    const options = [{ key: 'RE', text: 'Risk Event Entry' }];

    it('labels a function "Choose <function> Episodes" from the dropdown option', () => {
      expect(episodeLabelFor('RE', options)).toBe('Choose Risk Event Entry Episodes');
    });

    it('falls back to the client function name when there is no option (group reports)', () => {
      expect(episodeLabelFor('RE')).toBe('Choose Risk Event Entry Episodes');
    });

    it('falls back to the code for an unknown function', () => {
      expect(episodeLabelFor('ZZZ')).toBe('Choose ZZZ Episodes');
    });

    it('uses the legacy special wordings', () => {
      const named = (code: string) => episodeLabelFor(code, [{ key: code, text: 'Fn' }]);
      expect(named('EMHE')).toBe('Choose Employees For Fn');
      expect(named('WKCPE')).toBe('Choose Employees For Fn');
      expect(named('PCE')).toBe('Choose Providers For Fn');
      expect(named('PCR')).toBe('Choose Providers For Fn');
      expect(named('PVR')).toBe('Choose Providers For Fn');
      expect(named('PCO')).toBe('Choose Providers/Orgs For Fn');
      expect(named('PRVE')).toBe('Choose Providers/Orgs For Fn');
      expect(named('CMEE')).toBe('Choose Course For CME Entry');
      expect(named('CMEO')).toBe('Choose Course For CME Entry');
      expect(named('CMTE')).toBe('Choose Committee/Department For Attendance Entry');
      expect(named('CMTES')).toBe('Choose Committee/Department For Attendance Entry');
      expect(named('CMTEG')).toBe('Choose Committee/Department For Attendance Entry');
      expect(named('PRAC')).toBe('Choose Provider Practice For Fn');
    });

    it('labels focus functions with the linked focus name, else the function name', () => {
      const functions = [{ FunctionCode: 'FEE' as MidasFunctions, FocusName: 'SEPSIS' }];
      expect(episodeLabelFor('FEE', [{ key: 'FEE', text: 'Focus Study' }], functions)).toBe(
        'Choose Focus Episodes For SEPSIS'
      );
      ['FPE', 'FPRE', 'FBE', 'FOE'].forEach((code) =>
        expect(episodeLabelFor(code, [{ key: code, text: 'Focus Study' }]))
          .withContext(code)
          .toBe('Choose Focus Episodes For Focus Study')
      );
    });

    it('trims the function code', () => {
      expect(episodeLabelFor(' RE ', options)).toBe('Choose Risk Event Entry Episodes');
    });
  });
});
