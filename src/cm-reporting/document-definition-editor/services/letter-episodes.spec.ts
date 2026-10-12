import { ReporTrackDocumentFunction } from 'projects/cm-midas-api/model/reporTrackDocumentFunction';
import { documentNeedsEpisodes, SEEKER_LETTER_FUNCTIONS } from './letter-episodes';

describe('letter-episodes', () => {
  const fns = (...codes: (string | undefined)[]): ReporTrackDocumentFunction[] =>
    codes.map((FunctionCode) => ({ FunctionCode }) as ReporTrackDocumentFunction);

  describe('documentNeedsEpisodes', () => {
    it('is false for null, undefined and an empty list', () => {
      expect(documentNeedsEpisodes(null)).toBeFalse();
      expect(documentNeedsEpisodes(undefined)).toBeFalse();
      expect(documentNeedsEpisodes([])).toBeFalse();
    });

    it('is false when the first function has no code', () => {
      expect(documentNeedsEpisodes(fns(undefined))).toBeFalse();
      expect(documentNeedsEpisodes(fns(''))).toBeFalse();
      expect(documentNeedsEpisodes(fns('   '))).toBeFalse();
    });

    it('is true for a non-Seeker function code', () => {
      expect(documentNeedsEpisodes(fns('ADM'))).toBeTrue();
    });

    it('is false for every Seeker letter function', () => {
      SEEKER_LETTER_FUNCTIONS.forEach((code) => expect(documentNeedsEpisodes(fns(code))).toBeFalse());
    });

    it('trims the code before comparing', () => {
      expect(documentNeedsEpisodes(fns(' PCR '))).toBeFalse();
    });

    it('compares case-sensitively', () => {
      expect(documentNeedsEpisodes(fns('pcr'))).toBeTrue();
    });

    it('only considers the first function', () => {
      expect(documentNeedsEpisodes(fns('PCR', 'ADM'))).toBeFalse();
      expect(documentNeedsEpisodes(fns('ADM', 'PCR'))).toBeTrue();
    });
  });
});
