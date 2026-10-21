import { Observable, of, throwError } from 'rxjs';
import { DictFilter, Dictionary, MidasFunctions } from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { AssignmentFieldOption } from 'src/cm-model/staff-assign-method';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { readAssignmentFieldOptions, readFacilityOptions } from './assignment-lookups';

describe('assignment-lookups', () => {
  let dictionaryService: jasmine.SpyObj<DictionaryService>;
  let warnSpy: jasmine.Spy;

  const collect = (source: Observable<AssignmentFieldOption[]>): AssignmentFieldOption[] => {
    let result: AssignmentFieldOption[] = undefined as never;
    source.subscribe((options) => (result = options));
    return result;
  };

  beforeEach(() => {
    dictionaryService = jasmine.createSpyObj<DictionaryService>('DictionaryService', ['getDictionary']);
    warnSpy = spyOn(console, 'warn');
  });

  describe('readFacilityOptions', () => {
    it('reads the facilities dictionary unpaged and unnarrowed', () => {
      dictionaryService.getDictionary.and.returnValue(of({ Results: { Dict: [{ OID: 1, Name: 'Main' }] } }) as never);

      const result = collect(readFacilityOptions(dictionaryService));

      expect(dictionaryService.getDictionary).toHaveBeenCalledWith(
        DictionaryEnum.Facilities as never,
        { MaxToReturn: 10000 },
        false
      );
      expect(result).toEqual([{ key: 1, text: 'Main', code: '' }]);
      expect(warnSpy).not.toHaveBeenCalled();
    });

    it('reads terms from an array Results', () => {
      dictionaryService.getDictionary.and.returnValue(of({ Results: [{ OID: 3, Name: 'A', Code: 'AC' }] }) as never);

      expect(collect(readFacilityOptions(dictionaryService))).toEqual([{ key: 3, text: 'A', code: 'AC' }]);
    });

    it('reads terms from any array-valued property when there is no Dict', () => {
      dictionaryService.getDictionary.and.returnValue(
        of({ Results: { Count: 1, Facilities: [{ OID: 4, Description: 'Desc' }] } }) as never
      );

      expect(collect(readFacilityOptions(dictionaryService))).toEqual([{ key: 4, text: 'Desc', code: '' }]);
    });

    it('falls back through DisplayValue and Code for the label', () => {
      dictionaryService.getDictionary.and.returnValue(
        of({ Results: { Dict: [{ OID: 5, DisplayValue: 'Disp' }, { OID: 6, Code: 'C6' }] } }) as never
      );

      expect(collect(readFacilityOptions(dictionaryService))).toEqual([
        { key: 5, text: 'Disp', code: '' },
        { key: 6, text: 'C6', code: 'C6' },
      ]);
    });

    it('strips quotes, control characters and surrounding whitespace from labels', () => {
      dictionaryService.getDictionary.and.returnValue(
        of({ Results: { Dict: [{ OID: 7, Name: '  "Quoted"\u0001é ' }] } }) as never
      );

      expect(collect(readFacilityOptions(dictionaryService))[0].text).toBe('Quoted');
    });

    it('drops terms with no OID or no text, including null items', () => {
      dictionaryService.getDictionary.and.returnValue(
        of({
          Results: {
            Dict: [null, { OID: 0, Name: 'Zero' }, { OID: 'x', Name: 'NaN' }, { OID: 8 }, { OID: 9, Name: 'Ok' }],
          },
        }) as never
      );

      expect(collect(readFacilityOptions(dictionaryService))).toEqual([{ key: 9, text: 'Ok', code: '' }]);
    });

    it('logs and returns an empty list when the object Results has no array', () => {
      dictionaryService.getDictionary.and.returnValue(
        of({ Results: { Count: 0 }, NumResults: 0, ColumnHeaders: ['a'] }) as never
      );

      expect(collect(readFacilityOptions(dictionaryService))).toEqual([]);
      expect(warnSpy).toHaveBeenCalledWith(
        'Dictionary returned no usable options',
        jasmine.objectContaining({ numResults: 0, columnHeaders: ['a'], resultKeys: ['Count'] })
      );
    });

    it('returns an empty list with null resultKeys when Results is missing', () => {
      dictionaryService.getDictionary.and.returnValue(of({}) as never);

      expect(collect(readFacilityOptions(dictionaryService))).toEqual([]);
      expect(warnSpy).toHaveBeenCalledWith(
        'Dictionary returned no usable options',
        jasmine.objectContaining({ resultKeys: null })
      );
    });

    it('returns an empty list when Results is a primitive', () => {
      dictionaryService.getDictionary.and.returnValue(of({ Results: 'nothing' }) as never);

      expect(collect(readFacilityOptions(dictionaryService))).toEqual([]);
      expect(warnSpy).toHaveBeenCalledWith(
        'Dictionary returned no usable options',
        jasmine.objectContaining({ resultKeys: null })
      );
    });

    it('returns an empty list when the response itself is null', () => {
      dictionaryService.getDictionary.and.returnValue(of(null) as never);

      expect(collect(readFacilityOptions(dictionaryService))).toEqual([]);
      expect(warnSpy).toHaveBeenCalledWith(
        'Dictionary returned no usable options',
        jasmine.objectContaining({ numResults: undefined, columnHeaders: undefined, resultKeys: null })
      );
    });

    it('logs and returns an empty list when the read fails', () => {
      const error = new Error('boom');
      dictionaryService.getDictionary.and.returnValue(throwError(() => error) as never);

      expect(collect(readFacilityOptions(dictionaryService))).toEqual([]);
      expect(warnSpy).toHaveBeenCalledWith('Dictionary read failed', jasmine.objectContaining({ error }));
    });
  });

  describe('readAssignmentFieldOptions', () => {
    it('uses the narrowed lookup and does not re-read when it returns options', () => {
      dictionaryService.getDictionary.and.returnValue(
        of({ Results: { Dict: [{ OID: 1, Name: 'Location' }] } }) as never
      );

      const result = collect(readAssignmentFieldOptions(dictionaryService));

      expect(result).toEqual([{ key: 1, text: 'Location', code: '' }]);
      expect(dictionaryService.getDictionary).toHaveBeenCalledTimes(1);
      expect(dictionaryService.getDictionary).toHaveBeenCalledWith(
        Dictionary.HCMStaffAssignMethodAssignment,
        {
          MaxToReturn: 10000,
          Filter: DictFilter.HCMSDAssignment,
          FunctionCode: MidasFunctions.URSD,
          EncounterOID: 0,
          EpisodeOID: 0,
          ShowDeactivatedTerms: false,
        },
        false
      );
    });

    it('falls back to the unnarrowed lookup when the narrowed one is empty', () => {
      dictionaryService.getDictionary.and.returnValues(
        of({ Results: { Dict: [] } }) as never,
        of({ Results: { Dict: [{ OID: 2, Name: 'Attending' }] } }) as never
      );

      const result = collect(readAssignmentFieldOptions(dictionaryService));

      expect(result).toEqual([{ key: 2, text: 'Attending', code: '' }]);
      expect(dictionaryService.getDictionary).toHaveBeenCalledTimes(2);
      expect(dictionaryService.getDictionary.calls.mostRecent().args).toEqual([
        Dictionary.HCMStaffAssignMethodAssignment,
        { MaxToReturn: 10000 },
        false,
      ]);
    });

    it('falls back to the unnarrowed lookup when the narrowed one fails', () => {
      dictionaryService.getDictionary.and.returnValues(
        throwError(() => new Error('x')) as never,
        of({ Results: [{ OID: 3, Name: 'Service' }] }) as never
      );

      expect(collect(readAssignmentFieldOptions(dictionaryService))).toEqual([{ key: 3, text: 'Service', code: '' }]);
    });

    it('returns an empty list when both reads are empty', () => {
      dictionaryService.getDictionary.and.returnValue(of({ Results: [] }) as never);

      expect(collect(readAssignmentFieldOptions(dictionaryService))).toEqual([]);
      expect(dictionaryService.getDictionary).toHaveBeenCalledTimes(2);
    });
  });
});
