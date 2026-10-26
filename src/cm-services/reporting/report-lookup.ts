import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { MidasFunctions, ReporTrackDocumentFunction } from 'projects/cm-midas-api';
import { catchError, map, Observable, of } from 'rxjs';
import { CareManagementFunctions, CMFunction, FeatureLevel } from 'src/cm-model/classes/care-management-functions';
import { CoreService } from 'src/cm-services/core/core.service';

/** The reporting screen hosting the lookup — legacy `PatientLookup.SetupReportingConfig` (`PatientLookup.vb:2064-2117`). */
export type ReportLookupHost = 'ReporTrack' | 'User Report Processing';

export interface ReportLookupFunctionOptions {
  functionCode: MidasFunctions;
  isEpisodeLevel: boolean;
  isPatientLevel: boolean;
  host: ReportLookupHost;
  /** Episode lookups only: offer the function's Non-Patient search, as legacy sets `dicNonPatient.Dictionary`. */
  allowNonPatient?: boolean;
}

/** Legacy looks these up through another function's info (`LetterEpisodes.vb:903-907`): URE/FEE/CDIE as EE, FPE as REG. */
const LOOKUP_LEVEL_OVERRIDES: Partial<Record<string, 'Patient' | 'Encounter'>> = {
  URE: 'Encounter',
  FEE: 'Encounter',
  CDIE: 'Encounter',
  FPE: 'Patient',
};

/** Function definition the lookup is driven by (`LetterEpisodes.vb:903-907`). */
const LOOKUP_DEFINITION_CODES: Partial<Record<string, MidasFunctions>> = {
  URE: MidasFunctions.EE,
  CDIE: MidasFunctions.EE,
};

/** Focus functions keep the episode step: legacy follows the lookup with its focus-episode picker (`LetterEpisodes.vb:935-1057`). */
const FOCUS_EPISODE_FUNCTIONS: readonly string[] = ['FEE', 'FPE'];

export interface ReportLookupLevel {
  isEpisodeLevel: boolean;
  isPatientLevel: boolean;
}

const cmFunctions = new CareManagementFunctions();

/**
 * Lookup level for a reporting episode lookup, as legacy `FunctionInfo` (`FunctionInfo.vb:50-71`) + `DoPatientLookup`
 * (`PatientLookupSupport.vb:117`): episode picker only when the server definition has `AllowSelectEpisode`, patient form
 * level when its `Level` is Patient. The client `FeatureLevel` is only the fallback (no code, CMDL, focus, definition error).
 */
export const reportLookupLevel = (
  coreService: CoreService,
  functionCode: string,
  featureLevel: FeatureLevel | undefined = cmFunctions.getFunctionFromFunctionCode(
    (functionCode ?? '').trim() as MidasFunctions
  )?.FeatureLevel
): Observable<ReportLookupLevel> => {
  const code = (functionCode ?? '').trim();
  const fallback: ReportLookupLevel = {
    isEpisodeLevel: featureLevel === FeatureLevel.Episode,
    isPatientLevel: featureLevel === FeatureLevel.Patient,
  };
  if (!code || code === MidasFunctions.CMDL || FOCUS_EPISODE_FUNCTIONS.includes(code)) {
    return of(fallback);
  }
  return coreService.getFunctionDefn(LOOKUP_DEFINITION_CODES[code] ?? (code as MidasFunctions)).pipe(
    map((defn) =>
      defn ? { isEpisodeLevel: !!defn.AllowSelectEpisode, isPatientLevel: defn.Level === 'Patient' } : fallback
    ),
    catchError(() => of(fallback))
  );
};

/**
 * The patient lookup `CMFunction` for a reporting lookup. Titled as legacy: "Patient lookup", "Encounter lookup" or
 * "Episode lookup" (an encounter-level function that selects episodes), then " - <host>". The level is first taken from
 * the client's function list; the lookup then corrects it from the server function definition (`TitleHost`), as legacy
 * reads `FunctionDefn.Level` / `AllowSelectEpisode`. Legacy re-mapped codes and the prompt-field lookups (CMDL) keep theirs.
 */
export const reportLookupFunction = (opts: ReportLookupFunctionOptions): CMFunction => {
  const { functionCode, isEpisodeLevel, isPatientLevel, host } = opts;
  const override = LOOKUP_LEVEL_OVERRIDES[functionCode?.trim()];
  const level = override ?? (isPatientLevel ? 'Patient' : isEpisodeLevel ? 'Episode' : 'Encounter');
  const followsDefinition = !override && functionCode?.trim() !== MidasFunctions.CMDL;
  const nonPatientDictionary = opts.allowNonPatient
    ? cmFunctions.getFavoriteListDataForItem(functionCode)?.LookupOptions?.NonPatientDictionary
    : undefined;
  return {
    FunctionCode: functionCode,
    ClickAction: isEpisodeLevel ? 'reportEpisodeLookup' : 'reportEncounterLookup',
    DisplayName: isPatientLevel ? 'Patient' : 'Encounter',
    LookupOptions: {
      FormLevel: isPatientLevel ? 'Patient' : 'Encounter',
      ReadOnly: true,
      HideOptionOnlyFieldsWithData: true,
      Title: `${level} lookup - ${host}`,
      ...(followsDefinition && { TitleHost: host }),
      ...(nonPatientDictionary && { NonPatientDictionary: nonPatientDictionary }),
    },
  };
};

/**
 * Legacy `LetterEpisodes` label for the entries to merge (`LetterEpisodes.vb:196-237`, `:1260`), without the colon.
 * The function name comes from the dropdown option, else the client's function list (group reports carry only a code).
 */
export const episodeLabelFor = (
  functionCode: string,
  options: readonly ISymplDropdownOption[] = [],
  functions: readonly ReporTrackDocumentFunction[] = []
): string => {
  const code = (functionCode ?? '').trim();
  const functionName =
    options.find((o) => o.key?.toString() === code)?.text?.toString() ||
    cmFunctions.getFavoriteListDataForItem(code as MidasFunctions)?.DisplayName ||
    code;
  switch (code) {
    case 'EMHE':
    case 'WKCPE':
      return `Choose Employees For ${functionName}`;
    case 'PCE':
    case 'PCR':
    case 'PVR':
      return `Choose Providers For ${functionName}`;
    case 'PCO':
    case 'PRVE':
      return `Choose Providers/Orgs For ${functionName}`;
    case 'CMEE':
    case 'CMEO':
      return 'Choose Course For CME Entry';
    case 'CMTE':
    case 'CMTES':
    case 'CMTEG':
      return 'Choose Committee/Department For Attendance Entry';
    case 'PRAC':
      return `Choose Provider Practice For ${functionName}`;
    case 'FPRE':
    case 'FEE':
    case 'FPE':
    case 'FBE':
    case 'FOE': {
      const focusName = functions.find((f) => f.FunctionCode?.toString() === code)?.FocusName;
      return `Choose Focus Episodes For ${focusName || functionName}`;
    }
    default:
      return `Choose ${functionName} Episodes`;
  }
};
