import { catchError, map, Observable, of, switchMap } from 'rxjs';
import {
  DictFilter,
  Dictionary,
  DictLookupParameters,
  DictLookupResults,
  MidasFunctions,
} from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { AssignmentFieldOption } from 'src/cm-model/staff-assign-method';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';

/**
 * The two dictionary reads the Assignment Definition tab's assignment-field screens share — the
 * encounter fields the assignment dropdowns offer, and the facilities the per-facility grid lists.
 *
 * Plain functions rather than a service: the only thing either needs injected is `DictionaryService`,
 * and every screen that calls them already has one.
 */

/** Read in one unpaged response — neither a dropdown nor the facility grid pages its source. */
const MAX_TO_RETURN = 10000;

/**
 * The encounter fields staff assignments can be split on, as MIDAS narrows them for this screen.
 *
 * Four parameters from the captured client request are deliberately not repeated. `Input` is `'?'`
 * there, that client's shorthand for "every term", but the web API takes `Input` as the text typed into
 * a lookup box and matches on it, so a literal `'?'` returns nothing. `PageSize` is left off so the
 * whole list comes back in one response instead of a first page plus a work id to page through.
 * `LookupID` and `UserOID` are a site's lookup id and the signed-in user — neither is a constant, and
 * the API resolves the user from the request token.
 */
const ASSIGNMENT_FIELD_LOOKUP: DictLookupParameters = {
  MaxToReturn: MAX_TO_RETURN,
  Filter: DictFilter.HCMSDAssignment,
  FunctionCode: MidasFunctions.URSD,
  EncounterOID: 0,
  EpisodeOID: 0,
  ShowDeactivatedTerms: false,
};

/** The same dictionary read unnarrowed, used when the narrowed read comes back empty. */
const UNNARROWED_ASSIGNMENT_FIELD_LOOKUP: DictLookupParameters = { MaxToReturn: MAX_TO_RETURN };

/** Facilities for the grid. Matches what the per-facility rules screen asks for. */
const FACILITY_LOOKUP: DictLookupParameters = { MaxToReturn: MAX_TO_RETURN };

/**
 * Shape of a term returned by a dictionary lookup. Which of the label columns is populated depends on
 * the dictionary, so all of them are allowed for and read in order.
 */
interface DictItem {
  OID?: number;
  Name?: string;
  Description?: string;
  DisplayValue?: string;
  Code?: string;
}

/** A term's display text, stripped of the quotes and control characters a dictionary read can carry. */
const labelFor = (item: DictItem): string => {
  const label = item?.Name ?? item?.Description ?? item?.DisplayValue ?? item?.Code ?? '';
  return label
    .replace(/[^\x20-\x7E]+/g, '')
    .replace(/"/g, '')
    .trim();
};

/**
 * Pulls the term rows out of a lookup response. `Results` is typed `any` because the shape varies by
 * dictionary: most answer `{ Dict: [...] }`, some answer the array directly, and the rest name the
 * array after themselves — so any array-valued property will do as a last resort.
 */
const termsFrom = (results: DictLookupResults): DictItem[] => {
  const payload = results?.Results as unknown;
  if (Array.isArray(payload)) {
    return payload as DictItem[];
  }
  if (!payload || typeof payload !== 'object') {
    return [];
  }
  const named = (payload as { Dict?: DictItem[] }).Dict;
  if (Array.isArray(named)) {
    return named;
  }
  const anyArray = Object.values(payload as Record<string, unknown>).find((value) => Array.isArray(value));
  return (anyArray as DictItem[]) ?? [];
};

/** Reads a dictionary and turns it into options. Never throws — a failed read is an empty list. */
const readTerms = (
  dictionaryService: DictionaryService,
  dictNum: Dictionary,
  parameters: DictLookupParameters
): Observable<AssignmentFieldOption[]> =>
  dictionaryService.getDictionary(dictNum, { ...parameters }, false).pipe(
    map((results: DictLookupResults) => {
      // The only terms left out are those with no OID to save or no text to show, neither of which can
      // be offered as a choice.
      const options = termsFrom(results)
        .map((item) => ({ key: Number(item?.OID) || 0, text: labelFor(item), code: item?.Code ?? '' }))
        .filter((option) => option.key > 0 && !!option.text);
      if (!options.length) {
        // An empty list has three possible causes — the server returned nothing, it returned rows under
        // a key this does not read, or the rows carry their OID and label under other names. Only the
        // response itself tells you which, so it is logged whole.
        console.warn('Dictionary returned no usable options', {
          dictNum,
          parameters,
          numResults: results?.NumResults,
          columnHeaders: results?.ColumnHeaders,
          resultKeys: results?.Results && typeof results.Results === 'object' ? Object.keys(results.Results) : null,
          results,
        });
      }
      return options;
    }),
    catchError((error: unknown) => {
      // Logged rather than shown: the caller decides whether an empty read is worth a toast, and the
      // parameters are what tell you which of the reads failed.
      console.warn('Dictionary read failed', { dictNum, parameters, error });
      return of([] as AssignmentFieldOption[]);
    })
  );

/**
 * What the "First Assignment" / "Second Assignment" dropdowns offer, on both sides of the Assignment
 * Definition tab's "Multiple Facility Assignments" toggle — the encounter fields work can be split on.
 * `key` is the dictionary number stored in `Assign1DictNumber` / `Assign2DictNumber`.
 */
export const readAssignmentFieldOptions = (
  dictionaryService: DictionaryService
): Observable<AssignmentFieldOption[]> =>
  readTerms(dictionaryService, Dictionary.HCMStaffAssignMethodAssignment, ASSIGNMENT_FIELD_LOOKUP).pipe(
    // A database that does not recognise the narrowing answers with an empty list rather than an error,
    // and an empty option list is an unusable screen. The unnarrowed read returns the same dictionary,
    // just without the filter applied, so every term it offers is still an assignment field.
    switchMap((options) =>
      options.length
        ? of(options)
        : readTerms(
            dictionaryService,
            Dictionary.HCMStaffAssignMethodAssignment,
            UNNARROWED_ASSIGNMENT_FIELD_LOOKUP
          )
    )
  );

/** Every facility in the tenant, one per row of the "Multiple Facility Assignments" grid. */
export const readFacilityOptions = (
  dictionaryService: DictionaryService
): Observable<AssignmentFieldOption[]> =>
  readTerms(dictionaryService, DictionaryEnum.Facilities, FACILITY_LOOKUP);
