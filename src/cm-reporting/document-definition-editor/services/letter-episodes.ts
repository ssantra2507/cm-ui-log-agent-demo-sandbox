import { ReporTrackDocumentFunction } from 'projects/cm-midas-api/model/reporTrackDocumentFunction';

/**
 * Legacy `ReporTrack.IsSeekerFunction` (`ReporTrack.vb:5701-5712`) — "CMRES" is the pseudo code for Committee Roster Entry -
 * Staff. A document whose first function is one of these is a Seeker letter: no episodes dialog.
 */
export const SEEKER_LETTER_FUNCTIONS: readonly string[] = [
  'PCR', 'PCE', 'PCO', 'CMRE', 'CMRES', 'CTW', 'PVR', 'PRAC', 'CMEE', 'CMEO', 'CMTE', 'CMTES', 'CMTEG', 'FBE', 'FOE', 'LEAD',
];

/**
 * Whether Generate asks for the episodes to merge (`ReporTrack.vb:8098-8101` + `GetLetterParams` `:7956-7957`): a function is
 * linked, the first one has a code, and it is not a Seeker letter. Mirrored server-side by D7.
 */
export const documentNeedsEpisodes = (functions: readonly ReporTrackDocumentFunction[] | null | undefined): boolean => {
  const code = (functions?.[0]?.FunctionCode ?? '').trim();
  return !!code && !SEEKER_LETTER_FUNCTIONS.includes(code);
};
